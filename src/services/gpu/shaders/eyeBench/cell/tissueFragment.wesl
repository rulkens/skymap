// eyeBench/cell/tissueFragment.wesl — the eye bench's ganglion cell (a spike): its opaque parts as
// the eye's wet soft tissue (eye/tissue.wesl) under the eye's light, over eye/vertex.wesl. The
// frame is micrometres round the nucleus; the windows stand 2 m off, so they light it as the eye.
// A cut removes the half past its plane (crisp, no bevel); every part is closed, so a back face
// seen through the cut stands for the part's section: lit flat on the plane's normal, a shade
// darker, as the eye's inner walls are. Without a cut a back face is only seen through the
// membrane's open seam round a dendrite, and shades as the tube's inside.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::lib::math::PI;

// The part's linear albedo (CELL_PARTS, sRGB-decoded on the CPU).
override ALBEDO_R: f32;
override ALBEDO_G: f32;
override ALBEDO_B: f32;
// Lobe (rad), F0, film: a soft, slightly wet lobe, as the eye's plainer tissue [M].
const CELL_SURFACE = vec3<f32>(0.3, 0.03, 0.25);
// A section's share of its part's albedo, so a cut reads as cut and not as skin [M].
const SECTION_SHADE: f32 = 0.75;
const ANY_FIBRE = vec3<f32>(1.0, 0.0, 0.0);

@fragment
fn fs(in: EyeVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  let point = in.positionMm;
  if (dot(eye.clipPlane.xyz, point) > eye.clipPlane.w) {
    discard;
  }
  let albedo = vec3<f32>(ALBEDO_R, ALBEDO_G, ALBEDO_B);
  let normal = normalize(in.normal);
  let spread = length(fwidth(normal));
  if (!front && any(eye.clipPlane.xyz != vec3<f32>(0.0))) {
    let section = diffuseIrradiance(point, eye.clipPlane.xyz, vec3<f32>(0.0));
    return vec4<f32>(SECTION_SHADE * albedo / PI * section, 1.0);
  }
  let facing = select(-normal, normal, front);
  let view = normalize(point - eye.cameraPosMm);
  let tissue = Tissue(albedo, CELL_SURFACE.x, CELL_SURFACE.y, CELL_SURFACE.z, 0.0, ANY_FIBRE);
  return vec4<f32>(tissueRadiance(point, facing, facing, view, tissue, spread), 1.0);
}
