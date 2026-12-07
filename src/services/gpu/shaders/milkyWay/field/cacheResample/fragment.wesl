// cacheResample/fragment.wesl — one linear cube tap along this texel's own
// ray, the same ray the direct splat passes build for it (cameraRayFromNdc at
// the texel centre), so a served frame samples the radiance the direct frame
// would have computed. LOD 0: the cubes have no mips, and their face size is
// chosen so a face texel subtends no more than a live one.

import package::lib::fullscreenTri::FullscreenOut;
import package::lib::camera::cameraRayFromUv;
import package::milkyWay::field::cacheResample::io::resample;
import package::milkyWay::field::cacheResample::io::cacheCube;
import package::milkyWay::field::cacheResample::io::cacheSmp;

@fragment
fn fs(input: FullscreenOut) -> @location(0) vec4<f32> {
  let rayDir = cameraRayFromUv(
    input.uv, resample.camRight.xyz, resample.camUp.xyz, resample.camFwd.xyz, resample.frustum,
  );
  return textureSampleLevel(cacheCube, cacheSmp, rayDir, 0.0) * resample.gain.x;
}
