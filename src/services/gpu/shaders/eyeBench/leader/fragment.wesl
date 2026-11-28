// eyeBench/leader/fragment.wesl — ink with a dark casing, so a thin line reads on the white of the
// eye and on the black of the pupil alike. Premultiplied output for the OVER blend.

import package::eyeBench::leader::io::CASING_PX;
import package::eyeBench::leader::io::LeaderVsOut;

// The casing's own opacity where there is no ink.
const CASING_ALPHA: f32 = 0.55;
// Each edge fades over one px, centred on it.
const EDGE_HALF_PX: f32 = 0.5;

@fragment
fn fs(in: LeaderVsOut) -> @location(0) vec4<f32> {
  let distance = select(abs(in.shape.y), length(in.shape.xy), in.shape.w > 0.5);
  let ink = clamp(in.shape.z + EDGE_HALF_PX - distance, 0.0, 1.0);
  let casing = clamp(in.shape.z + CASING_PX - distance, 0.0, 1.0);
  let alpha = in.color.a * casing * mix(CASING_ALPHA, 1.0, ink);
  return vec4<f32>(in.color.rgb * ink * alpha, alpha);
}
