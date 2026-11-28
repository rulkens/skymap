// eye/clip.wesl — the bench's cut view: one plane (io.wesl `clipPlane`) removes the half of the
// eye where dot(normal, point) > offset. The all-zero plane removes nothing, so with no cut this
// costs every fragment one dot product and a never-taken discard.

import package::eye::io::eye;

fn cutAway(pointMm: vec3<f32>) -> bool {
  return dot(eye.clipPlane.xyz, pointMm) > eye.clipPlane.w;
}
