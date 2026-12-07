// dustMap/fragment.wesl — splats the PRIMARY galaxy's dust slice into a
// screen-space column map: additively accumulating FOUR depth-sliced
// optical-depth channels (tau_0..tau_3, see io.wesl's dustSlices doc) per
// pixel, at fieldTex's own divisor-matched resolution (createGalaxyEngine.ts's
// dustMapTex declaration — NOT full canvas res). dustTransmit/fragment.wesl
// turns this map into the per-slice attenuations the emission fragments
// sample; the JWST view mode (dustPresent/fragment.wesl) reads it too,
// summing the four channels to present the total column through a palette
// instead of using it to attenuate emission.

import package::milkyWay::field::dustMap::io::DustMapOut;
import package::milkyWay::field::dustMap::carve::RHO0;
import package::milkyWay::field::dustMap::carve::dustCarved;
import package::milkyWay::field::dustMap::carve::dustInCloud;
import package::milkyWay::field::dustMap::carve::dustCarveHalfWidth;
import package::milkyWay::field::dustMap::carve::dustCutSq;
import package::lib::camera::cameraRayFromNdc;
import package::lib::gaussianIntegral::gaussianRayCoeffs;
import package::lib::gaussianIntegral::expHalfErfcTails;
import package::lib::gaussianIntegral::ERFC_SATURATED_ARG;
import package::lib::gaussianIntegral::GAUSS_PI;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;
import package::milkyWay::field::io::dustNoiseTex;
import package::milkyWay::field::io::dustNoiseSmp;
import package::milkyWay::field::dustDetail::dustDetailMultiplier;

// dustRenorm[0] — Task 9's Larson massPerR2 consume-time scale (formerly
// dustParticleCloud.ts's own massPerR2, deleted with its placement body,
// Task 16), GPU-written by ringReduce.wesl's
// csSurvivorSum kernel (a storage read_write binding in THAT pipeline) and
// read here as read-only storage — no uniform round trip, since the CPU
// never learns this value (it depends on which particles the GPU's own
// survival filter kept). Declared HERE rather than io.wesl's shared
// FieldUniforms: this tier's own scale, not a header row every pipeline
// pays for (same "declared where it's used" precedent as dustDetail.wesl's
// 3/7/8 — see io.wesl's own header). Binding 14: the next free number past
// io.wesl's own 0-13 and dustDetail.wesl's 3/7/8.
@group(0) @binding(14) var<storage, read> dustRenorm: array<f32>;

// stretchNoiseCoord — S5 wisp anisotropy, stage 1: elongates the shared
// noise field along the disc's local AZIMUTHAL (tangential) direction at worldPos
// by compressing the sample coordinate's tangential component by 1/stretch
// — the field then varies more slowly along rotation, so features read as
// stretched along it. Assumes the disc plane is XZ (io.wesl's comps doc:
// "Index 1 of M is the DISC POLE (+Y)"), so the tangent is just the in-plane
// radial direction rotated 90 degrees; no per-component orientation is read.
// A stage 2 would replace this generic proxy with the per-instance ISM
// orientation field (a vertex fetch + varying) — not built now.
// stretch <= 1 is the identity (today's isotropic field); the near-pole
// early-out avoids a zero-length normalize where worldPos.xz is ~0.
fn stretchNoiseCoord(worldPos: vec3<f32>, stretch: f32) -> vec3<f32> {
  if (stretch <= 1.0) {
    return worldPos;
  }
  let inPlane = vec2<f32>(worldPos.x, worldPos.z);
  let radialDistance = length(inPlane);
  if (radialDistance < 1e-6) {
    return worldPos;
  }
  let radial = inPlane / radialDistance;
  let tangent = vec2<f32>(-radial.y, radial.x);
  let alongRadial = dot(inPlane, radial);
  let alongTangent = dot(inPlane, tangent) / stretch;
  let stretchedInPlane = alongRadial * radial + alongTangent * tangent;
  return vec3<f32>(stretchedInPlane.x, worldPos.y, stretchedInPlane.y);
}

// dustNoiseWeighted — the shared, band-limited ridged-fbm sample BOTH S5's
// carve mask and dustNoiseMultiplier's interior erosion read; sharing the
// fetch means the two describe one coherent noisy cloud instead of two
// decorrelated ones (see dustCarveMask's own doc). 'worldPos' is the ray's
// world-space closest-approach point to this Gaussian, 'depth' its distance
// along the ray (both already computed by the caller as rayOrigin + rayDir*tPeak /
// tPeak). Sampled at explicit LOD 0, no derivatives: this is a splat quad,
// so neighbouring fragments can belong to wildly different depths, and
// hardware-derivative LOD would pick the wrong footprint for at least one of
// them. Returns noiseSample in [0,1], mean ~0.5 by construction — see
// dustNoiseMultiplier's own doc for why that mean matters.
fn dustNoiseWeighted(worldPos: vec3<f32>, depth: f32, stretch: f32) -> f32 {
  let coord = stretchNoiseCoord(worldPos, stretch) / uniforms.dustNoise.x;
  let bands = textureSampleLevel(dustNoiseTex, dustNoiseSmp, coord, 0.0);

  // dustMapHeightPx (counts2.y) is dustMapTex's own pixel height (io.wesl);
  // (tanUp - tanDown) times depth is the view frustum's world-space height
  // at this depth, so over the pixel height it is world units per pixel —
  // this fragment's own footprint at 'depth'.
  let pxWorld = depth * (uniforms.frustum.w - uniforms.frustum.z) / uniforms.counts2.y;
  if (pxWorld <= 0.0) {
    // Neutral: 0.5 is dustNoiseMultiplier's own no-op input (signedNoise=0 there), and
    // it zeroes S5's carve*(noiseSample-0.5) perturbation the same way.
    return 0.5;
  }

  // Four bands at 1x/2x/4x/8x the base tile frequency (dustNoiseBake.wesl),
  // weighted by a rough 1/f falloff (0.5/0.25/0.15/0.10) then REQUIRED to be
  // band-limited: at galaxy-wide zoom the high bands are far sub-pixel, and
  // sampling them unfiltered crawls badly under camera motion. A band's
  // weight ramps to zero once its wavelength has shrunk under ~2 world-space
  // pixels, and holds its full base weight once comfortably resolved.
  let weight1x = 0.5 * clamp(uniforms.dustNoise.x / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight2x = 0.25 * clamp((uniforms.dustNoise.x / 2.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight4x = 0.15 * clamp((uniforms.dustNoise.x / 4.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight8x = 0.10 * clamp((uniforms.dustNoise.x / 8.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);

  let wSum = weight1x + weight2x + weight4x + weight8x;
  let weighted = bands.x * weight1x + bands.y * weight2x + bands.z * weight4x + bands.w * weight8x;
  return weighted / max(wSum, 1e-6);
}

// dustNoiseMultiplier — shapes a shared dustNoiseWeighted sample 'noiseSample' (mean
// ~0.5) into a mean-1 density multiplier that erodes the particle cloud's
// own column (see io.wesl's dustNoise doc for why every dust component takes
// this branch now). Contrast is applied as a SIGNED power of 'signedNoise' rather than
// a plain pow(noiseSample, g) on noiseSample itself, specifically to stay odd about signedNoise=0: an odd
// function preserves mean(signedNoise)=0 for a symmetric signedNoise, so the multiplier keeps
// mean 1 at ANY contrast setting — the cloud's total measured tau still
// holds in expectation, erosion only redistributes it. This only preserves
// the mean as well as noiseSample's own ~0.5 assumption already does (ridged fbm is
// not exactly symmetric); no new debt beyond that pre-existing
// approximation. The max(0, ...) clamp biases that mean very slightly
// upward at amplitudes above 1 (it can only clip the low tail, never the
// high one, since noiseSample in [0,1] bounds the unclamped term to [1-amp, 1+amp]);
// accepted rather than corrected — the slider tops out at 1.5, so the bias
// is small and the alternative (renormalising after the clamp) would cost a
// second pass over the same four samples for no visible gain.
fn dustNoiseMultiplier(noiseSample: f32) -> f32 {
  let signedNoise = 2.0 * noiseSample - 1.0;
  let shaped = sign(signedNoise) * pow(abs(signedNoise), uniforms.dustNoise.w);
  return max(0.0, 1.0 + uniforms.dustNoise.y * shaped);
}

// dustCarveMask — S5 silhouette carving, in BOUNDARY space rather than
// density space: the first S5 attempt smoothstepped radialWeight +
// carve*(noiseSample-0.5) directly, which sharpened the Gaussian's ~1-2 sigma contour
// into a hard ellipse outline at every carve, including carve near 0. Here
// the un-carved boundary sits at RHO0 (carve.wesl), so all visible change is
// noise BITING inward from nothing: nothing hardens at low carve, and
// nothing bulges past RHO0 at high carve.
//
// rho = sqrt(coeffs.z) is the Mahalanobis DISTANCE in sigma at the ray's closest
// approach (coeffs.z = gaussianRayCoeffs' q(tPeak), already the SQUARED
// Mahalanobis distance per gaussianIntegral.wesl's own derivation). 'noiseSample' is
// the SAME shared, band-limited sample dustNoiseMultiplier reads (mean
// ~0.5); rhoB = RHO0*(1 - carve*noiseSample) pulls the boundary inward only (noiseSample in
// [0,1], carve in [0,1] => rhoB in [0, RHO0]), so mean bite depth scales
// with carve * mean(noiseSample). The smoothstep's half-width
// (dustCarveHalfWidth) is sharpness's whole effect. carve.wesl's dustCutSq
// stops the quad where this mask is 0 for any noise: a boundary that could
// move outward would be clipped there.
fn dustCarveMask(rho: f32, noiseSample: f32, carve: f32) -> f32 {
  let halfWidth = dustCarveHalfWidth();
  let rhoB = RHO0 * (1.0 - carve * noiseSample);
  return 1.0 - smoothstep(rhoB - halfWidth, rhoB + halfWidth, rho);
}

// Edge-on gate for S4: the ISM map is 2D (closestPoint.xz only), so rays near
// the disc plane hit nearly one texel over a vertical run of fragments ->
// stripes 'breakup' can't hide. Gated per RAY (rayDir.y, its dot with the +Y
// disc pole), never on camFwd: a ray's dust must not depend on the camera
// basis, or the direction cache's cube faces disagree along their seams.
// Eyeballed; |rayDir.y| -> 1 (along the pole) must stay an exact no-op below.
const EDGE_ON_START: f32 = 0.15;
const EDGE_ON_FULL: f32 = 0.45;

@fragment
fn fs(input: DustMapOut) -> @location(0) vec4<f32> {
  // Reconstructs the world-space ray from the interpolated NDC, exactly as
  // fieldSplat/fragment.wesl's fs does — the two must agree pixel-for-pixel
  // since the map is later read back at the SAME framebuffer coordinates.
  let rayDir = cameraRayFromNdc(input.ndc, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);
  let rayOrigin = uniforms.eye.xyz;

  let dustOffset = u32(uniforms.counts.y);
  let rec = comps[dustOffset + input.inst];
  let originFromCenter = rayOrigin - rec.center;

  let coeffs = gaussianRayCoeffs(originFromCenter, rayDir, rec.invCovDiagonal, rec.invCovOffDiagonal);
  let quadraticCoeff = coeffs.x;

  // coeffs.z is the ray's closest-approach squared Mahalanobis distance. Past
  // the cut the vertex stage sized the quad with, this fragment sits in a
  // corner of the quad's rectangle, where the component adds nothing.
  // quadraticCoeff < 1e-12 leaves coeffs.z at gaussianRayCoeffs' null-space
  // 0.0, which never trips this, so it falls through to the guard below.
  let carveActive = dustCarved(input.inst);
  if (coeffs.z > dustCutSq(carveActive)) {
    return vec4<f32>(0.0);
  }

  // quadraticCoeff < 1e-12: ray in this component's covariance null space — additive
  // blend means "contribute nothing" is the correct default, not a fallback
  // path (there's no other estimate to fall back to for one instance).
  if (quadraticCoeff < 1e-12) {
    return vec4<f32>(0.0);
  }

  // x(t) = (b + a*t) / sqrt(2a) is expHalfErfc's own lower-limit argument
  // (gaussianIntegral.wesl); erfcArgAtNear is x(0). Saturated positive, the
  // whole column lies behind the eye: nothing to add, and no noise fetch.
  let sqrtHalfA = sqrt(2.0 * quadraticCoeff);
  let erfcArgAtNear = coeffs.y / sqrtHalfA;
  if (erfcArgAtNear >= ERFC_SATURATED_ARG) {
    return vec4<f32>(0.0);
  }

  // -b/a is this component's own closest-approach depth along the ray;
  // clamped to 0 because a component whose peak is behind the eye still
  // contributes column density in front of it. Hoisted ahead of the slice
  // math below (S5): the carve test right after needs it for the shared
  // noise sample, and is meant to skip that math on a miss — the actual
  // perf win, not just a colour clamp.
  let tPeak = max(-coeffs.y / quadraticCoeff, 0.0);
  let closestPoint = rayOrigin + rayDir * tPeak;

  // Erosion and S5 carving both apply to every dust component — input.inst
  // is this draw's index within the dust slice ('rec' above indexes comps by
  // dustOffset + input.inst), and cloudOffset (dustNoise.z) is where the
  // cloud components start within that same slice (io.wesl's dustNoise doc);
  // it is always 0 now that the particle cloud is the only dust tier, so
  // this gate never skips either path. Kept rather than deleted since the
  // uniform layout still reserves the field.
  let noiseActive = uniforms.dustNoise.y > 0.0 && dustInCloud(input.inst);

  // Shared fetch (S5): the sample happens once, when EITHER path needs it,
  // and both read the identical 'noiseSample' — see dustNoiseWeighted's own doc.
  var noiseSample = 0.5;
  if (noiseActive || carveActive) {
    noiseSample = dustNoiseWeighted(closestPoint, tPeak, uniforms.dustCarve.z);
  }

  // carve <= 0 is the MANDATORY identity: skip the branch outright rather
  // than compute a smoothstep that would be near-1 but not exactly 1, which
  // would still reshape the silhouette (io.wesl's dustCarve doc).
  var carveMask = 1.0;
  if (carveActive) {
    let rho = sqrt(coeffs.z);
    carveMask = dustCarveMask(rho, noiseSample, uniforms.dustCarve.x);
    // The early-out: a carved-away fragment skips the four expHalfErfc
    // evaluations below entirely, the perf win this feature buys back for
    // itself (io.wesl's dustCarve doc) — the boundary rhoB shrinks toward
    // the core as carve rises, so the early-out fires more often the harder
    // the carve.
    if (carveMask <= 0.0) {
      return vec4<f32>(0.0);
    }
  }

  // tails[k] is this component's own column from slice edge t_k (t_0 = 0)
  // to infinity — the same closed form as a whole-ray column integral; each
  // further edge adds a*t_k/sqrtHalfA to erfcArgAtNear. amplitude
  // (rec.amplitude) is the component's central V-band extinction density.
  // rec.amplitude is RAW radius^2-derived mass (placeDust.wesl's own doc) —
  // dustRenorm[0] applies the Larson renorm at splat time instead of baking
  // it into the record, so every OTHER reader of comps (a future per-extra
  // dust loop) still sees the un-renormalized value.
  let coeff = rec.amplitude * dustRenorm[0] * sqrt(GAUSS_PI / (2.0 * quadraticCoeff));
  let aOverSqrtHalfA = quadraticCoeff / sqrtHalfA;
  let tails = coeff
    * expHalfErfcTails(
      coeffs.z,
      vec4<f32>(erfcArgAtNear) + aOverSqrtHalfA * vec4<f32>(0.0, uniforms.dustSlices.xyz),
    );
  // Slice k's own column is the tail mass BETWEEN its two edges (tail(t4 =
  // infinity) is 0, folded in directly rather than a fourth expHalfErfc
  // call). Each difference of two close tail values loses precision as the
  // slice narrows (the erfc rational approximation is not bit-exact
  // monotonic across its two branches — gaussianIntegral.wesl's erfc x>=0/
  // x<0 split); clamped at 0 so that cancellation noise never becomes a
  // small negative tau feeding the additive accumulation, rather than
  // trusting it to stay non-negative on every GPU's math library.
  var slices = max(tails - vec4<f32>(tails.yzw, 0.0), vec4<f32>(0.0));

  // S5's mask, applied after the slice math it early-out past above — a
  // fragment that reaches here either has carving off or survived the mask
  // test, so this is always a no-op or a genuine attenuation, never the
  // carved-away case (that already returned).
  if (carveActive) {
    slices = slices * carveMask;
  }
  // Erosion is a DENSITY modulation, not a depth-dependent one, so the same
  // scalar multiplies all four slices. 'noiseSample' is the fetch shared with S5 above
  // (dustNoiseWeighted's own doc) — computed once whichever path needed it
  // first.
  if (noiseActive) {
    slices = slices * dustNoiseMultiplier(noiseSample);
  }
  // S4: same sample point as the erosion noise above, for the same reason —
  // per-fragment, per-component, so the map's top octave parallaxes with the
  // splats rather than stamping a flat disc-plane decal. Its own gate
  // (dustDetail.x <= 0) is independent of noiseAmp: erosion off must not
  // disable map detail. The ratio is a density term, so it applies to all
  // four slices alike. The map is 2D, so its ratio alone is constant along a
  // vertical ray through the cloud; dustDetailMultiplier's 'breakup' scales
  // just the deviation from 1 by a mean-1 sample of the same noise volume
  // erosion uses, above, so the vertical coherence breaks up while the
  // column ratio holds in expectation.
  // Where this ray's fade is 0 (a ray along the disc) the term is an exact
  // no-op, so its two fetches are not paid. The branch differs per fragment,
  // which is legal only because both fetches are textureSampleLevel.
  let edgeOnFade = smoothstep(EDGE_ON_START, EDGE_ON_FULL, abs(rayDir.y));
  if (uniforms.dustDetail.x > 0.0 && edgeOnFade > 0.0) {
    // Half-tile offset decorrelates this breakup field from the erosion
    // field sampled at the unoffset coordinate above; reusing the same
    // field would correlate two multiplicative terms and bias the
    // product's mean.
    let bands = textureSampleLevel(
      dustNoiseTex, dustNoiseSmp, closestPoint / uniforms.dustNoise.x + vec3<f32>(0.5), 0.0,
    );
    let breakupWeight = 2.0 * bands.y; // 2x band, mean ~0.5 -> breakupWeight mean ~1.
    let pxWorld = tPeak * (uniforms.frustum.w - uniforms.frustum.z) / uniforms.counts2.y;
    var breakup = 1.0;
    if (pxWorld > 0.0) {
      // Band-limited like dustNoiseMultiplier's own weight2x term above, but
      // ramped toward NEUTRAL 1.0, not 0: sub-pixel breakup would crawl
      // under camera motion exactly like unweighted erosion bands, and at
      // that distance the banding it exists to hide is itself sub-pixel.
      let resolved = clamp((uniforms.dustNoise.x / 2.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
      breakup = mix(1.0, breakupWeight, resolved);
    }
    let detail = dustDetailMultiplier(closestPoint, breakup);
    slices = slices * (1.0 + (detail - 1.0) * edgeOnFade);
  }
  return slices;
}
