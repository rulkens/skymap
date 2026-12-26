// lib/volumeSample.wesl — one scalar-field read along a march in the stored box's local [0,1]³:
// the coarse base mip pyramid at a distance-picked LOD, or the native-resolution detail region
// (DetailRegionDraw) inside its boxes, mixed in a fading shell. The REGION override stays in the
// calling shader (WESL exports no module vars), which passes it in as `regionMode`.

import package::lib::volumeRaymarch::intersectAabb;

// The detail region (DetailRegionDraw): boxes in the stored box's local [0,1]³, the texture
// repeat-sampled at local · texScale. vec3 alignment alone places every member (no pad members).
// Written through its generated layout by drawVolumeFields and drawDustExtinction.
struct RegionUniforms {
  settledLo: vec3<f32>, voxelMpc: f32,
  settledHi: vec3<f32>, fadeW: f32,
  texScale: vec3<f32>,
  intoLo: vec3<f32>,
  intoHi: vec3<f32>,
  outLo: vec3<f32>,
  outHi: vec3<f32>,
};

// Where along the ray the region serves, in local distance: its settled box, and the fading shells
// `into` (weighed at fadeW) and `out` (at 1 − fadeW), as RegionUniforms names them. Unused spans stay empty.
struct RegionSpans {
  settledSpan: vec2<f32>,
  intoSpan: vec2<f32>,
  outSpan: vec2<f32>,
};

// `level`: 0 region, 1 fading in, 2 fading out, 3 + the base LOD (capped at 5); LEVEL_TINTS order.
struct VolumeSample {
  value: f32,
  level: u32,
};

// A box's span along the ray, ended at tGate: past it a pixel spans more than one native voxel,
// so the base serves it. A zero-sized box gives an empty span, never a match (tests are half-open).
fn regionSpan(origin: vec3<f32>, dir: vec3<f32>, boxLo: vec3<f32>, boxHi: vec3<f32>, tGate: f32) -> vec2<f32> {
  let hit = intersectAabb(origin, dir, boxLo, boxHi);
  return vec2<f32>(hit.x, min(hit.y, tGate));
}

// The camera is the ray origin, so local distance t times mpcPerT (|M·dir|) is world distance and
// one pixel spans t·mpcPerT / (pxPerRad·baseVoxelMpc) base voxels: the LOD is log2(t) + this.
fn volumeLodOffset(mpcPerT: f32, pxPerRad: f32, baseVoxelMpc: f32) -> f32 {
  return log2(mpcPerT / (pxPerRad * baseVoxelMpc));
}

// Explicit LOD: a caller's saturation `break` makes control flow non-uniform, where
// textureSample's implicit derivatives are undefined. One volume read, two only in a fading
// shell; the region's texels are valid only inside its boxes. regionMode: 0 base only, 1 steady,
// 2 fading.
fn sampleVolume(base: texture_3d<f32>, baseSampler: sampler, region: texture_3d<f32>,
                regionSampler: sampler, regionMode: u32, spans: RegionSpans, texScale: vec3<f32>,
                fadeW: f32, pos: vec3<f32>, rayDistance: f32, lodOffset: f32, maxLod: f32) -> VolumeSample {
  var value: f32;
  var level = 0u;
  if (regionMode != 0u && rayDistance >= spans.settledSpan.x && rayDistance < spans.settledSpan.y) {
    value = textureSampleLevel(region, regionSampler, pos * texScale, 0.0).r;
  } else {
    let lod = clamp(log2(max(rayDistance, 1e-6)) + lodOffset, 0.0, maxLod);
    value = textureSampleLevel(base, baseSampler, pos, lod).r;
    level = 3u + min(u32(round(lod)), 2u);
    // Both shells contain the settled box and meet only in it, so a sample here lies in at most one.
    if (regionMode == 2u) {
      let inInto = rayDistance >= spans.intoSpan.x && rayDistance < spans.intoSpan.y;
      let inOut = rayDistance >= spans.outSpan.x && rayDistance < spans.outSpan.y;
      if (inInto || inOut) {
        let regionValue = textureSampleLevel(region, regionSampler, pos * texScale, 0.0).r;
        value = mix(value, regionValue, select(1.0 - fadeW, fadeW, inInto));
        level = select(2u, 1u, inInto);
      }
    }
  }
  return VolumeSample(value, level);
}
