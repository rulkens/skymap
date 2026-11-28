// eye/muscleWallFragment.wesl — the muscles' inner walls a cut opens (innerWallFragment.wesl's
// dark matte), drawn by the muscles themselves because only their vertices carry the distance to
// the far end: a wall left whole would show dark through the dissolving outside.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::innerWallRadiance;
import package::eye::io::EyeFibreVertexOut;

@fragment
fn fs(in: EyeFibreVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(in.farEndMm, in.clip.xy)) {
    discard;
  }
  return vec4<f32>(innerWallRadiance(in.positionMm, cutBevel(in.positionMm, -normalize(in.normal))), 1.0);
}
