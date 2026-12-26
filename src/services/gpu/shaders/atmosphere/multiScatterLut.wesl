// atmosphere/multiScatterLut.wesl — the multiple-scattering LUT bake (compute).
//
// The view-independent 32x32 table of second-and-higher-order scattering at
// (sun-zenith cosine, altitude), Hillaire 2020 section 5: higher orders are taken
// as isotropic and summed in closed form, so there is no self-dependency to barrier
// against. Samples the transmittance LUT, never itself. Baked after it at startup.
// One workgroup per texel, one thread per ray (a thread-per-texel loop left a phone
// GPU 1,024 threads per body); partial sums tree-reduce in workgroup memory.
//
// Comments single-quoted, never backticks. Literal 'package::' imports.

import package::atmosphere::scattering::ScatteringParams;
import package::atmosphere::scattering::sampleMediumIsotropic;
import package::atmosphere::scattering::marchDistance;
import package::atmosphere::scattering::sampleTransmittanceToTop;
import package::atmosphere::scattering::UNIFORM_PHASE;
import package::atmosphere::scattering::EXTINCTION_EPS;
import package::lib::math::PI;

// The LUT dimensions are NOT restated here — they derive from
// 'textureDimensions(outTex)' at dispatch, so the renderer's createTexture size
// ('MULTI_SCATTER_LUT_SIZE') is their single home and cannot drift from a mirror.
// Sphere-of-directions sampling: SQRT_SAMPLES per axis, so SQRT_SAMPLES^2 rays
// (8 -> 64). The march is short (a low-frequency estimate), so a modest step
// count suffices.
const MULTI_SCATTER_SQRT_SAMPLES: u32 = 8u;
const MULTI_SCATTER_STEPS: f32 = 20.0;
// One workgroup per texel, one thread per ray: the workgroup size IS the ray count.
const MULTI_SCATTER_RAY_COUNT: u32 = MULTI_SCATTER_SQRT_SAMPLES * MULTI_SCATTER_SQRT_SAMPLES;

// Per-ray partial sums, tree-reduced to slot 0 by the workgroup.
var<workgroup> partialLum: array<vec3<f32>, MULTI_SCATTER_RAY_COUNT>;
var<workgroup> partialFms: array<vec3<f32>, MULTI_SCATTER_RAY_COUNT>;

@group(0) @binding(0) var<uniform> params: ScatteringParams;
@group(0) @binding(1) var transmittanceLut: texture_2d<f32>;
@group(0) @binding(2) var lutSamp: sampler;
@group(0) @binding(3) var outTex: texture_storage_2d<rgba16float, write>;

// The two accumulators one ray contributes: 'lum' the second-order in-scatter,
// 'fms' the multi-scatter-as-1 transfer factor (both per-channel).
struct RayContribution {
  lum: vec3<f32>,
  fms: vec3<f32>,
};

// integrateRay — march one direction from 'rayStart' (at radius 'radius') toward the sphere
// boundary, accumulating the second-order in-scatter (isotropic phase) and the
// transfer factor, plus a Lambertian ground bounce if the ray lands on the
// surface. 'sunDir' is the sun in this local frame.
fn integrateRay(rayStart: vec3<f32>, dir: vec3<f32>, sunDir: vec3<f32>) -> RayContribution {
  let bottom = params.planetRadiusKm;
  let top = params.atmosphereTopKm;
  let tMax = marchDistance(rayStart, dir, bottom, top);
  let stepLength = tMax / MULTI_SCATTER_STEPS;

  var lum = vec3<f32>(0.0);
  var fms = vec3<f32>(0.0);
  var throughput = vec3<f32>(1.0);

  var stepIndex: u32 = 0u;
  loop {
    if (f32(stepIndex) >= MULTI_SCATTER_STEPS) { break; }
    let sampleDistance = (f32(stepIndex) + 0.5) * stepLength;
    let pos = rayStart + dir * sampleDistance;
    let radius = length(pos);
    let up = pos / radius;
    let sunCosZenith = dot(up, sunDir);

    let medium = sampleMediumIsotropic(params, pos);
    let sampleTransmittance = exp(-medium.extinction * stepLength);
    let sunTransmittance = sampleTransmittanceToTop(transmittanceLut, lutSamp, bottom, top, radius, sunCosZenith);

    // Total scattering coefficient at this point, summed over constituents.
    // Higher orders are treated as isotropic, so no phase weighting.
    let scattering = medium.scatterTotal;

    // Second-order source: sun light reaching this point, scattered with the
    // isotropic phase. Integrated analytically across the step via the standard
    // '(S - S*T) / extinction' closed form (exact for constant coefficients over
    // the short step).
    let source = sunTransmittance * scattering * UNIFORM_PHASE;
    let sInt = (source - source * sampleTransmittance) / max(medium.extinction, vec3<f32>(EXTINCTION_EPS));
    lum = lum + throughput * sInt;

    // Transfer factor: same analytic integral of the scattering coefficient
    // alone (the fraction of a unit of uniform radiance re-scattered).
    let msInt = (scattering - scattering * sampleTransmittance) / max(medium.extinction, vec3<f32>(EXTINCTION_EPS));
    fms = fms + throughput * msInt;

    throughput = throughput * sampleTransmittance;
    stepIndex = stepIndex + 1u;
  }

  // Ground bounce: if the ray reached the surface, add the Lambertian reflection
  // of the sunlight that arrives there (isotropic albedo / PI, weighted by the
  // sun incidence and the throughput surviving to the ground).
  let hitPos = rayStart + dir * tMax;
  let rGround = length(hitPos);
  if (rGround <= bottom + 1e-3) {
    let up = hitPos / rGround;
    let sunCosZenith = dot(up, sunDir);
    if (sunCosZenith > 0.0) {
      let sunTransmittance = sampleTransmittanceToTop(transmittanceLut, lutSamp, bottom, top, bottom, sunCosZenith);
      lum = lum + throughput * sunTransmittance * sunCosZenith * params.groundAlbedo / PI;
    }
  }

  var out: RayContribution;
  out.lum = lum;
  out.fms = fms;
  return out;
}

@compute @workgroup_size(MULTI_SCATTER_RAY_COUNT)
fn cs(
  @builtin(workgroup_id) texel: vec3<u32>,
  @builtin(local_invocation_index) rayIndex: u32,
) {
  let dims = textureDimensions(outTex);
  let uv = (vec2<f32>(f32(texel.x), f32(texel.y)) + vec2<f32>(0.5)) / vec2<f32>(dims);

  // Invert the linear (sunCosZenith, altitude) mapping to recover this texel's
  // sample point + sun direction.
  let sunCosZenith = uv.x * 2.0 - 1.0;
  let radius = mix(params.planetRadiusKm, params.atmosphereTopKm, uv.y);
  let rayStart = vec3<f32>(0.0, 0.0, radius);
  let sunDir = vec3<f32>(sqrt(max(0.0, 1.0 - sunCosZenith * sunCosZenith)), 0.0, sunCosZenith);

  // Uniform sphere sampling: azimuth theta from the first index, polar via
  // 'cosPhi = 1 - 2*randB' (equal-area in cos), so the directions are evenly
  // spread over the sphere. The 4*PI solid angle and the 1/(4*PI) isotropic
  // phase cancel, so averaging the per-ray contributions is the correct sphere
  // integral. This thread's ray: azimuth-major over the 8x8 grid.
  let azimuthIndex = rayIndex / MULTI_SCATTER_SQRT_SAMPLES;
  let polarIndex = rayIndex % MULTI_SCATTER_SQRT_SAMPLES;
  let randA = (f32(azimuthIndex) + 0.5) / f32(MULTI_SCATTER_SQRT_SAMPLES);
  let randB = (f32(polarIndex) + 0.5) / f32(MULTI_SCATTER_SQRT_SAMPLES);
  let theta = 2.0 * PI * randA;
  let cosPhi = 1.0 - 2.0 * randB;
  let sinPhi = sqrt(max(0.0, 1.0 - cosPhi * cosPhi));
  let dir = vec3<f32>(cos(theta) * sinPhi, sin(theta) * sinPhi, cosPhi);

  let contribution = integrateRay(rayStart, dir, sunDir);
  partialLum[rayIndex] = contribution.lum;
  partialFms[rayIndex] = contribution.fms;
  workgroupBarrier();

  // Tree reduction: the barrier sits OUTSIDE the divergent 'if' so every thread
  // reaches it (WGSL requires uniform control flow at a barrier).
  var stride = MULTI_SCATTER_RAY_COUNT / 2u;
  loop {
    if (stride == 0u) { break; }
    if (rayIndex < stride) {
      partialLum[rayIndex] = partialLum[rayIndex] + partialLum[rayIndex + stride];
      partialFms[rayIndex] = partialFms[rayIndex] + partialFms[rayIndex + stride];
    }
    workgroupBarrier();
    stride = stride / 2u;
  }

  if (rayIndex != 0u) {
    return;
  }
  let invCount = 1.0 / f32(MULTI_SCATTER_RAY_COUNT);
  let inScatter = partialLum[0] * invCount;
  let transfer = partialFms[0] * invCount;

  // Infinite-bounce geometric series: each bounce re-scatters 'transfer' of the
  // previous, so the total is 1/(1 - transfer) per channel. transfer < 1 for any
  // physical atmosphere, so the denominator stays positive.
  let sumScattering = vec3<f32>(1.0) / max(vec3<f32>(1.0) - transfer, vec3<f32>(EXTINCTION_EPS));
  let psi = inScatter * sumScattering;

  textureStore(outTex, vec2<u32>(texel.x, texel.y), vec4<f32>(psi, 1.0));
}
