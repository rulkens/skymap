// dustExtinction/fragment.wesl — the extinction march: each pixel's eye ray through the dust box,
// τ_V accumulated as ρ · ZGR23_TO_AV · Δs_pc and recorded at every fixed slice edge it crosses,
// packed by lib::extinction. Line-for-line TS twin: tests/helpers/extinction/dustMarchWgslPort.ts,
// whose parity test holds it to the build-time column (tools/volumes/dust/dustColumnTau.ts).
//
// The ray parameter is world Mpc (the local direction is NOT renormalized after invModel), so
// the slice edges and Δs convert with one constant and sampleVolume's LOD terms take mpcPerT = 1.

import package::lib::extinction::EXTINCTION_SLICE_COUNT;
import package::lib::extinction::EXTINCTION_SLICE_EDGES_PC;
import package::lib::extinction::extinctionPack;
import package::lib::fullscreenTri::FullscreenOut;
import package::lib::sceneDepthRay::sceneRayDir;
import package::lib::util::raySphere;
import package::lib::volumeRaymarch::intersectAabb;
import package::lib::volumeSample::RegionSpans;
import package::lib::volumeSample::RegionUniforms;
import package::lib::volumeSample::regionSpan;
import package::lib::volumeSample::sampleVolume;
import package::lib::volumeSample::volumeLodOffset;
import package::dustExtinction::io::DustExtinctionUniforms;

// Mirrors of ZGR23_TO_AV (tools/volumes/dust/data/zgr23ToAv.ts) and SCALE_UNITS.MPC_TO_PC, pinned
// by dustExtinction.parity.test.ts.
const ZGR23_TO_AV: f32 = 2.8;
const MPC_TO_PC: f32 = 1000000.0;

// One buffer per view slot (createViewSlotUniformRing): dome faces draw before one submit.
@group(0) @binding(0) var<uniform> uniforms: DustExtinctionUniforms;
@group(1) @binding(0) var volume: texture_3d<f32>;
@group(1) @binding(1) var volumeSampler: sampler;
// r8unorm blue-noise ranks, size wide, slices × size tall; only slice 0 is read (see fs).
@group(1) @binding(2) var jitterMask: texture_2d<f32>;
// bakeDustOccupancy's code per level-0 brick: bit 0 empty, then a bit per face with dust beyond.
@group(1) @binding(3) var occupancy: texture_3d<u32>;

@group(2) @binding(0) var<uniform> region: RegionUniforms;
@group(2) @binding(1) var regionTex: texture_3d<f32>;
@group(2) @binding(2) var regionSampler: sampler;
override REGION: u32 = 0u;   // 0 base only, 1 steady, 2 fading

@fragment
fn fs(in: FullscreenOut) -> @location(0) vec4<u32> {
  let rayDirWorld = sceneRayDir(in.uv, uniforms.invViewProj, uniforms.cameraPosWorld);
  let origin = (uniforms.invModelMatrix * vec4<f32>(uniforms.cameraPosWorld, 1.0)).xyz;
  let dir = (uniforms.invModelMatrix * vec4<f32>(rayDirWorld, 0.0)).xyz;
  let boxRange = intersectAabb(origin, dir, vec3<f32>(0.0), vec3<f32>(1.0));
  // The cube's corners past the map's sphere hold zeros: march only the overlap, so the same
  // step count covers less of an outward ray. Both clips share t, world Mpc.
  let sphereRange = raySphere(uniforms.cameraPosWorld, rayDirWorld, vec3<f32>(0.0),
                              uniforms.supportRadiusMpc);
  let tMin = max(boxRange.x, sphereRange.x);
  let tMax = min(boxRange.y, sphereRange.y);
  if (tMax <= tMin) {
    return vec4<u32>(0u);
  }

  // One fixed mask slice, not the frame-cycled one the accumulating density march reads: nothing
  // averages this row over frames, so a cycling phase would make every dimmed star twinkle.
  let maskSize = textureDimensions(jitterMask).x;
  let jitter = textureLoad(jitterMask, vec2<u32>(in.pos.xy) % vec2<u32>(maskSize), 0).r;

  let lodOffset = volumeLodOffset(1.0, uniforms.pxPerRad, uniforms.baseVoxelMpc);
  var spans = RegionSpans(vec2<f32>(0.0), vec2<f32>(0.0), vec2<f32>(0.0));
  if (REGION != 0u) {
    let tGate = uniforms.pxPerRad * region.voxelMpc;
    spans.settledSpan = regionSpan(origin, dir, region.settledLo, region.settledHi, tGate);
    if (REGION == 2u) {
      spans.intoSpan = regionSpan(origin, dir, region.intoLo, region.intoHi, tGate);
      spans.outSpan = regionSpan(origin, dir, region.outLo, region.outHi, tGate);
    }
  }
  let maxLod = f32(textureNumLevels(volume) - 1u);
  let bricks = vec3<f32>(textureDimensions(occupancy));
  // Half the coarsest mip's texel: how far a trilinear read reaches past a brick face. The region's
  // half voxel and the finer mips reach less.
  let skipMargin = 0.5 / vec3<f32>(textureDimensions(volume, u32(maxLod)));

  // Steps no longer than a centre-out ray's, radius / steps: a shorter chord takes fewer.
  let marchSteps = min(uniforms.steps,
                       ceil((tMax - tMin) * uniforms.steps / uniforms.supportRadiusMpc));
  let stepMpc = (tMax - tMin) / marchSteps;
  // τ per unit decoded density over one whole step.
  let tauPerRho = ZGR23_TO_AV * uniforms.densityScale * stepMpc * MPC_TO_PC;
  var taus: array<f32, EXTINCTION_SLICE_COUNT>;
  var tau = 0.0;
  // Edges nearer than the march entry keep τ = 0.
  var slice = 0u;
  while (slice < EXTINCTION_SLICE_COUNT && EXTINCTION_SLICE_EDGES_PC[slice] / MPC_TO_PC <= tMin) {
    slice++;
  }
  for (var stepIndex = 0u; stepIndex < u32(marchSteps); stepIndex++) {
    let stepStart = tMin + f32(stepIndex) * stepMpc;
    // One stratified read per step, at the mask's phase within it.
    let sampleDistance = stepStart + jitter * stepMpc;
    let samplePos = origin + dir * sampleDistance;
    let brick = clamp(floor(samplePos * bricks), vec3<f32>(0.0), bricks - 1.0);
    let occupancyCode = textureLoad(occupancy, vec3<u32>(brick), 0).r;
    if ((occupancyCode & 1u) != 0u) {
      let lowFaces = (vec3<u32>(occupancyCode) >> vec3<u32>(1u, 3u, 5u)) & vec3<u32>(1u);
      let highFaces = (vec3<u32>(occupancyCode) >> vec3<u32>(2u, 4u, 6u)) & vec3<u32>(1u);
      let emptyLo = brick / bricks + vec3<f32>(lowFaces) * skipMargin;
      let emptyHi = (brick + 1.0) / bricks - vec3<f32>(highFaces) * skipMargin;
      if (all(samplePos >= emptyLo) && all(samplePos <= emptyHi)) {
        // Every read up to the empty box's exit is 0: resume at the first sample past it, which
        // leaves τ and every edge exactly as the plain march would.
        let exitT = intersectAabb(origin, dir, emptyLo, emptyHi).y;
        let resume = clamp(u32(floor((exitT - tMin) / stepMpc - jitter)) + 1u, stepIndex + 1u,
                           u32(marchSteps));
        let resumeStart = tMin + f32(resume) * stepMpc;
        while (slice < EXTINCTION_SLICE_COUNT &&
               EXTINCTION_SLICE_EDGES_PC[slice] / MPC_TO_PC < resumeStart) {
          taus[slice] = tau;
          slice++;
        }
        stepIndex = resume - 1u;
        continue;
      }
    }
    let fieldSample = sampleVolume(volume, volumeSampler, regionTex, regionSampler, REGION, spans,
                                   region.texScale, region.fadeW, samplePos, sampleDistance,
                                   lodOffset, maxLod);
    // Filtered codes, then decoded: what the bake integrates too (WGSL has no expm1).
    let rho = exp(fieldSample.value * uniforms.logPeak) - 1.0;
    // An edge inside this step takes the running τ plus its share of the step.
    let stepEnd = stepStart + stepMpc;
    while (slice < EXTINCTION_SLICE_COUNT && EXTINCTION_SLICE_EDGES_PC[slice] / MPC_TO_PC < stepEnd) {
      let share = (EXTINCTION_SLICE_EDGES_PC[slice] / MPC_TO_PC - stepStart) / stepMpc;
      taus[slice] = tau + rho * tauPerRho * share;
      slice++;
    }
    tau += rho * tauPerRho;
  }
  // Edges past the march exit see the whole column.
  for (; slice < EXTINCTION_SLICE_COUNT; slice++) {
    taus[slice] = tau;
  }
  // r8unorm reaches 1.0, so a plain jitter − 0.5 would round τ = 0 up to code 1.
  return extinctionPack(taus, tau, jitter * (255.0 / 256.0) - 0.5);
}
