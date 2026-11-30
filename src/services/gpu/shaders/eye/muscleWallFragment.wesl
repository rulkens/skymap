// eye/muscleWallFragment.wesl — the muscles' back faces, drawn after their fronts, so seen only
// where the front before them is gone. Down a dissolving end they are the solid's section: facing
// the far end along the fibres, bare matte belly. Through a cut, outside that end, the inner wall
// (innerWallFragment.wesl's dark matte). The muscles draw them because only their vertices carry
// the distance to the far end: a wall left whole would show dark through the dissolving outside.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::innerWallRadiance;
import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::muscleFragment::BELLY_ALBEDO;
import package::eye::tissue::surfaceGradientDir;
import package::lib::math::PI;

@fragment
fn fs(in: EyeFibreVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(in.farEndMm, in.clip.xy)) {
    discard;
  }
  let inward = cutBevel(in.positionMm, -normalize(in.normal));
  // Up the fibre frame's along, toward the far end; derivatives before the branch.
  let section = surfaceGradientDir(inward, dpdxFine(in.positionMm), dpdyFine(in.positionMm),
    dpdxFine(in.fibre.x), dpdyFine(in.fibre.x), inward);
  if (any(eye.clipPlane.xyz != vec3<f32>(0.0)) && in.farEndMm >= eye.endFadeMm) {
    return vec4<f32>(innerWallRadiance(in.positionMm, inward), 1.0);
  }
  return vec4<f32>(BELLY_ALBEDO / PI * diffuseIrradiance(in.positionMm, section), 1.0);
}
