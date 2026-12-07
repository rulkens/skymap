// cacheResample/io.wesl — the direction cache's resample pass: one of its
// three cubes (dust tau, smooth field, DIG) read back into that tier's live
// reduced target, so everything downstream of the target is unchanged.
//
// CacheResampleUniforms, 80 bytes, mirrored by packCacheResampleUniforms.ts:
//
//   offset | field
//   0      | camRight  (xyz)
//   16     | camUp     (xyz)
//   32     | camFwd    (xyz)
//   48     | frustum   (tanLeft, tanRight, tanDown, tanUp), as FieldUniforms
//   64     | gain      (x; yzw unused)
//
// No eye: the cube was built at the eye, so only the direction selects.
// gain.x is 1 for the dust cube and the live exposure x galaxy weight for the
// emission cubes, which are baked at exposure 1.

struct CacheResampleUniforms {
  camRight: vec4<f32>,
  camUp: vec4<f32>,
  camFwd: vec4<f32>,
  frustum: vec4<f32>,
  gain: vec4<f32>,
}

@group(0) @binding(0) var<uniform> resample: CacheResampleUniforms;
@group(0) @binding(1) var cacheCube: texture_cube<f32>;
@group(0) @binding(2) var cacheSmp: sampler;
