// retinalCells/cell/tissueFragment.wesl — the eye bench's ganglion cell (a spike): its opaque parts as
// the eye's wet soft tissue (eye/tissue.wesl) under the eye's light, over vertex.wesl. The
// frame is micrometres round the nucleus; the windows stand 2 m off, so they light it as the eye.
// A cut removes the half past its plane (crisp, no bevel); every part is closed, so a back face
// seen through the cut stands for the part's section: lit flat on the plane's normal, a shade
// darker, as the eye's inner walls are. Without a cut a back face is only seen through the
// membrane's open seam round a dendrite, and shades as the tube's inside. `SURFACE` picks the
// part's relief (surface.wesl), bumped in µm: 0 compiles it out, so a plain part shades as before.

import package::eye::io::eye;
import package::eye::light::diffuseIrradiance;
import package::eye::sclera::scleraReliefNormal;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::retinalCells::cell::io::CellVertexOut;
import package::retinalCells::cell::io::placement;
import package::retinalCells::cell::surface::surfaceHeightUm;
import package::lib::math::PI;

// Lobe (rad), F0, film: a soft, slightly wet lobe, as the eye's plainer tissue [M].
const CELL_SURFACE = vec3<f32>(0.3, 0.03, 0.25);
// A section's share of its part's albedo, so a cut reads as cut and not as skin [M].
const SECTION_SHADE: f32 = 0.75;
const ANY_FIBRE = vec3<f32>(1.0, 0.0, 0.0);

override SURFACE: u32 = 0u;

@fragment
fn fs(in: CellVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  let point = in.positionMm;
  if (dot(eye.clipPlane.xyz, point) > eye.clipPlane.w) {
    discard;
  }
  let albedo = in.albedo;
  let normal = normalize(in.normal);
  let facing = select(-normal, normal, front);
  var relief = facing;
  var spread = length(fwidth(normal));
  if (SURFACE != 0u) {
    // The µm point's derivatives turned into the lit frame: lengths in µm, as the height is.
    let cellDx = dpdxFine(in.positionCell);
    let cellDy = dpdyFine(in.positionCell);
    let footprintUm = length(abs(cellDx) + abs(cellDy));
    // A back face is an inner wall or the cut's section: left plain, which also spares the hidden
    // side's fragments the pattern.
    var heightUm = 0.0;
    if (front) {
      heightUm = surfaceHeightUm(SURFACE, in.positionCell, footprintUm);
    }
    relief = scleraReliefNormal(facing, placement.normalFromCell * cellDx, placement.normalFromCell * cellDy,
      dpdxFine(heightUm), dpdyFine(heightUm));
    spread = length(fwidth(relief));
  }
  if (!front && any(eye.clipPlane.xyz != vec3<f32>(0.0))) {
    let section = diffuseIrradiance(point, eye.clipPlane.xyz, vec3<f32>(0.0));
    return vec4<f32>(SECTION_SHADE * albedo / PI * section, 1.0);
  }
  let view = normalize(point - eye.cameraPosMm);
  let tissue = Tissue(albedo, CELL_SURFACE.x, CELL_SURFACE.y, CELL_SURFACE.z, 0.0, ANY_FIBRE);
  return vec4<f32>(tissueRadiance(point, facing, relief, view, tissue, spread), 1.0);
}
