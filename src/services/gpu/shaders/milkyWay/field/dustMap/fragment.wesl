// dustMap/fragment.wesl — splats the PRIMARY galaxy's dust slice into a
// screen-space column map: additively accumulating FOUR depth-sliced
// optical-depth channels (tau_0..tau_3, see io.wesl's dustSlices doc) per
// pixel, at the dust map's own divisor. dustTransmit/fragment.wesl turns
// this map into the per-slice attenuations the emission fragments sample;
// the JWST view (dustPresent/fragment.wesl) sums the four channels instead.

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

// dustRenorm[0] — the Larson massPerR2 consume-time scale, GPU-written by
// ringReduce.wesl's csSurvivorSum (read_write in THAT pipeline) and read-only
// here: no uniform round trip, since the CPU never learns a value that
// depends on which particles the GPU's survival filter kept. Declared HERE,
// not in io.wesl, so 'layout: auto' binds it for this pass alone.
@group(0) @binding(14) var<storage, read> dustRenorm: array<f32>;

// stretchNoiseCoord — elongates the shared noise field along the disc's
// local AZIMUTHAL direction at worldPos by compressing the sample
// coordinate's tangential component by 1/stretch. Assumes the disc plane is
// XZ (io.wesl's comps doc), so the tangent is the in-plane radial direction
// rotated 90 degrees. stretch <= 1 is the identity; the near-pole early-out
// avoids a zero-length normalize.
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

// dustNoiseWeighted — the band-limited ridged-fbm sample BOTH the carve mask
// and dustNoiseMultiplier's erosion read, so the two describe one coherent
// noisy cloud. 'worldPos' is the ray's closest-approach point to this
// Gaussian, 'depth' its distance along the ray. Sampled at explicit LOD 0:
// on a splat quad neighbouring fragments can belong to wildly different
// depths, and hardware-derivative LOD would pick the wrong footprint.
// Returns a sample in [0,1], mean ~0.5.
fn dustNoiseWeighted(worldPos: vec3<f32>, depth: f32, stretch: f32) -> f32 {
  let coord = stretchNoiseCoord(worldPos, stretch) / uniforms.dustNoise.x;
  let bands = textureSampleLevel(dustNoiseTex, dustNoiseSmp, coord, 0.0);

  // (tanUp - tanDown) * depth is the frustum's world-space height at this
  // depth; over dustMapTex's pixel height (counts2.y) it is world units per
  // pixel, this fragment's footprint.
  let pxWorld = depth * (uniforms.frustum.w - uniforms.frustum.z) / uniforms.counts2.y;
  if (pxWorld <= 0.0) {
    // Neutral: 0.5 is dustNoiseMultiplier's no-op input, and the carve's.
    return 0.5;
  }

  // Four bands at 1x/2x/4x/8x the base tile frequency (dustNoiseBake.wesl),
  // weighted by a rough 1/f falloff and band-limited: a band's weight ramps
  // to zero once its wavelength is under ~2 world-space pixels, since
  // sub-pixel bands crawl under camera motion.
  let weight1x = 0.5 * clamp(uniforms.dustNoise.x / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight2x = 0.25 * clamp((uniforms.dustNoise.x / 2.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight4x = 0.15 * clamp((uniforms.dustNoise.x / 4.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
  let weight8x = 0.10 * clamp((uniforms.dustNoise.x / 8.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);

  let wSum = weight1x + weight2x + weight4x + weight8x;
  let weighted = bands.x * weight1x + bands.y * weight2x + bands.z * weight4x + bands.w * weight8x;
  return weighted / max(wSum, 1e-6);
}

// dustNoiseMultiplier — shapes a dustNoiseWeighted sample (mean ~0.5) into a
// mean-1 density multiplier. Contrast is a SIGNED power of signedNoise, odd
// about 0, so mean(signedNoise) = 0 survives it and the multiplier keeps
// mean 1 at ANY contrast: erosion redistributes the cloud's tau, it does not
// change the total. The max(0, ...) clamp biases the mean slightly upward at
// amplitudes above 1 (it clips only the low tail); accepted.
fn dustNoiseMultiplier(noiseSample: f32) -> f32 {
  let signedNoise = 2.0 * noiseSample - 1.0;
  let shaped = sign(signedNoise) * pow(abs(signedNoise), uniforms.dustNoise.w);
  return max(0.0, 1.0 + uniforms.dustNoise.y * shaped);
}

// dustCarveMask — silhouette carving in BOUNDARY space, not density space:
// smoothstepping radialWeight + carve*(noiseSample-0.5) directly sharpens the
// Gaussian's ~1-2 sigma contour into a hard ellipse outline even at carve
// near 0. Here the un-carved boundary sits at RHO0 (carve.wesl) and the
// noise only BITES inward: rhoB = RHO0*(1 - carve*noiseSample), in
// [0, RHO0]. rho = sqrt(coeffs.z) is the Mahalanobis distance in sigma at
// the ray's closest approach. carve.wesl's dustCutSq stops the quad where
// this mask is 0 for any noise: a boundary that could move outward would be
// clipped there.
fn dustCarveMask(rho: f32, noiseSample: f32, carve: f32) -> f32 {
  let halfWidth = dustCarveHalfWidth();
  let rhoB = RHO0 * (1.0 - carve * noiseSample);
  return 1.0 - smoothstep(rhoB - halfWidth, rhoB + halfWidth, rho);
}

// Edge-on gate for the detail term: the ISM map is 2D (closestPoint.xz
// only), so near edge-on a vertical run of fragments hits nearly one texel
// and stripes. camFwd.y (dot with the +Y disc pole), not the ray, tells
// face-on from edge-on. Eyeballed; |camFwd.y| -> 1 (face-on) must stay an
// exact no-op below.
const EDGE_ON_START: f32 = 0.15;
const EDGE_ON_FULL: f32 = 0.45;

@fragment
fn fs(input: DustMapOut) -> @location(0) vec4<f32> {
  // Reconstructs the world-space ray from the interpolated NDC exactly as
  // fieldSplat/fragment.wesl's fs does: the map is read back per screen
  // position, so the two must agree.
  let rayDir = cameraRayFromNdc(input.ndc, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);
  let rayOrigin = uniforms.eye.xyz;

  let dustOffset = u32(uniforms.counts.y);
  let rec = comps[dustOffset + input.inst];
  let originFromCenter = rayOrigin - rec.center;

  let coeffs = gaussianRayCoeffs(originFromCenter, rayDir, rec.invCovDiagonal, rec.invCovOffDiagonal);
  let quadraticCoeff = coeffs.x;

  // Past the cut the vertex stage sized the quad with, this fragment sits in
  // a corner of the quad's rectangle, where the component adds nothing. A
  // null-space ray leaves coeffs.z at 0.0, which never trips this, so it
  // falls through to the guard below.
  let carveActive = dustCarved(input.inst);
  if (coeffs.z > dustCutSq(carveActive)) {
    return vec4<f32>(0.0);
  }

  // Ray in this component's covariance null space: no column to add.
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

  // -b/a is this component's closest-approach depth along the ray, clamped
  // to 0: a component whose peak is behind the eye still contributes column
  // density in front of it.
  let tPeak = max(-coeffs.y / quadraticCoeff, 0.0);
  let closestPoint = rayOrigin + rayDir * tPeak;

  let noiseActive = uniforms.dustNoise.y > 0.0 && dustInCloud(input.inst);

  // One fetch, when EITHER path needs it: both read the identical sample.
  var noiseSample = 0.5;
  if (noiseActive || carveActive) {
    noiseSample = dustNoiseWeighted(closestPoint, tPeak, uniforms.dustCarve.z);
  }

  // carve <= 0 is the MANDATORY identity: a smoothstep near 1 but not
  // exactly 1 would still reshape the silhouette.
  var carveMask = 1.0;
  if (carveActive) {
    let rho = sqrt(coeffs.z);
    carveMask = dustCarveMask(rho, noiseSample, uniforms.dustCarve.x);
    // A carved-away fragment skips the four expHalfErfc evaluations below.
    if (carveMask <= 0.0) {
      return vec4<f32>(0.0);
    }
  }

  // tails[k] is this component's column from slice edge t_k (t_0 = 0) to
  // infinity; each further edge adds a*t_k/sqrtHalfA to erfcArgAtNear.
  // rec.amplitude is the central V-band extinction density, RAW: dustRenorm[0]
  // applies the Larson renorm at splat time, not in the record, so every
  // other reader of comps sees the un-renormalized value.
  let coeff = rec.amplitude * dustRenorm[0] * sqrt(GAUSS_PI / (2.0 * quadraticCoeff));
  let aOverSqrtHalfA = quadraticCoeff / sqrtHalfA;
  let tails = coeff
    * expHalfErfcTails(
      coeffs.z,
      vec4<f32>(erfcArgAtNear) + aOverSqrtHalfA * vec4<f32>(0.0, uniforms.dustSlices.xyz),
    );
  // Slice k's column is the tail mass BETWEEN its two edges (the tail at
  // infinity is 0). Clamped at 0: the erfc approximation is not monotonic
  // across its two branches, and cancellation noise must never become a
  // negative tau in the additive accumulation.
  var slices = max(tails - vec4<f32>(tails.yzw, 0.0), vec4<f32>(0.0));

  if (carveActive) {
    slices = slices * carveMask;
  }
  // Erosion is a DENSITY modulation, not a depth-dependent one, so the same
  // scalar multiplies all four slices.
  if (noiseActive) {
    slices = slices * dustNoiseMultiplier(noiseSample);
  }
  // The ISM map's detail term, at the erosion noise's sample point, so the
  // map's top octave parallaxes with the splats. Gated on dustDetail.x alone:
  // erosion off must not disable map detail. The map is 2D, so its ratio is
  // constant along a vertical ray; 'breakup' scales the deviation from 1 by a
  // mean-1 noise sample, which breaks that coherence while the column ratio
  // holds in expectation. At edgeOnFade 0 the term is an exact no-op, so its
  // two fetches are not paid.
  let edgeOnFade = smoothstep(EDGE_ON_START, EDGE_ON_FULL, abs(uniforms.camFwd.y));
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
      // Band-limited like weight2x above, but ramped toward NEUTRAL 1.0, not
      // 0: sub-pixel breakup would crawl under camera motion, and at that
      // distance the banding it exists to hide is itself sub-pixel.
      let resolved = clamp((uniforms.dustNoise.x / 2.0) / (2.0 * pxWorld) - 1.0, 0.0, 1.0);
      breakup = mix(1.0, breakupWeight, resolved);
    }
    let detail = dustDetailMultiplier(closestPoint, breakup);
    slices = slices * (1.0 + (detail - 1.0) * edgeOnFade);
  }
  return slices;
}
