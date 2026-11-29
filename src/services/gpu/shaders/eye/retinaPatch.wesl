// eye/retinaPatch.wesl — where the OCT patch's disc lies (`buildRetinaLayersMesh`, radius mirrored
// from `EYE_RETINA_PATCH_RADIUS_MM`, parity test), for the patch's fragment: whether a point is
// inside its solid, and the radiance of its top, the fundus as the retina mesh outside the disc
// shows it (retinaFragment.wesl, which leaves the patch its disc).

import package::eye::io::eye;
import package::eye::retina::RetinaChart;
import package::eye::retina::foveaCapillaries;
import package::eye::retina::fundusFloorRadiance;
import package::eye::retina::fundusRadiance;
import package::eye::retina::retinaChart;
import package::eye::retinaLayers::BM_BELOW_WALL_MM;
import package::eye::retinaLayers::SCAN_PIT_X;
import package::eye::retinaLayers::SCAN_PIT_Y;
import package::eye::retinaLayers::SCAN_PX_MM;
import package::eye::retinaLayers::WALL_CENTRE_Z_MM;
import package::eye::retinaLayers::WALL_RADIUS_MM;
import package::eye::retinaLayers::scanTexel;
import package::eye::retinaLayers::scanVolume;
import package::lib::analyticSphere::UvGradients;
import package::lib::util::raySphere;

const PATCH_RADIUS_MM: f32 = 1.35;
// Far from the ora: the retina map at full weight (oraSerrata.wesl `retinaShare`).
const FULL_RETINA: f32 = 1.0;

// How far out from the pit a scan texel lies along the wall, mm.
fn patchRadiusMm(texel: vec3<f32>) -> f32 {
  return length(texel.xy - vec2<f32>(SCAN_PIT_X, SCAN_PIT_Y)) * SCAN_PX_MM;
}

// Inside the disc and between the scan's top row and the volume's last (the patch's floor): the
// span a cut plane point must lie in for the patch's section to stand in for the cut face there.
// Until the volume lands its 1-texel stand-in leaves no span, so the cut face shows meanwhile.
fn retinaPatchHolds(point: vec3<f32>) -> bool {
  let texel = scanTexel(point);
  let floorRow = f32(textureDimensions(scanVolume).z) - 1.0;
  return patchRadiusMm(texel) <= PATCH_RADIUS_MM && texel.z >= 0.0 && texel.z <= floorRow;
}

// The ILM seen from the vitreous: the nearly clear retina over the fundus, shaded by the retina
// mesh's own `fundusRadiance` with its inputs: the map's relief, which holds the pit, laid on the
// smooth wall (the scan's sphere, within 0.1 degrees of the mesh's ellipsoid here) rather than on
// the scan's surface, which holds it too; so nothing steps at the rim. Two map reads over
// `gradients`, and the vessel map's two round the fovea. On the tissue window's rim it gives way,
// by `lifted`, to the floor its pixel would show were the tissue gone (`retinaPatchFloorSeen`), so
// where the window opens the floor takes over with no step: a third map read, on the rim alone.
fn retinaPatchTop(point: vec3<f32>, chart: RetinaChart, gradients: UvGradients, footprintMm: f32, lifted: f32) -> vec3<f32> {
  let wall = point - vec3<f32>(0.0, 0.0, WALL_CENTRE_Z_MM);
  let surface = fundusRadiance(point, chart, normalize(wall), point - eye.cameraPosMm, gradients, FULL_RETINA,
    foveaCapillaries(point, chart, footprintMm));
  if (lifted <= 0.0) {
    return surface;
  }
  return mix(surface, retinaPatchFloorSeen(point, gradients), lifted);
}

// The floor (`fundusFloorRadiance`, as the window's floor faces shade it) where the view through
// `point` meets it, taken on BM's sphere, which the pigment epithelium's face lies within microns of.
fn retinaPatchFloorSeen(point: vec3<f32>, gradients: UvGradients) -> vec3<f32> {
  let centre = vec3<f32>(0.0, 0.0, WALL_CENTRE_Z_MM);
  let radiusMm = WALL_RADIUS_MM + BM_BELOW_WALL_MM;
  let view = normalize(point - eye.cameraPosMm);
  let floorPoint = eye.cameraPosMm + view * raySphere(eye.cameraPosMm, view, centre, radiusMm).y;
  return fundusFloorRadiance(floorPoint, retinaChart(floorPoint), normalize(centre - floorPoint), gradients, centre, radiusMm);
}
