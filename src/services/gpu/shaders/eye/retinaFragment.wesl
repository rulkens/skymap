// eye/retinaFragment.wesl — the retina, the bowl a cut opens to view, in its measured material
// (packages/eye-bench/scripts/README.md "Retina map"; retinaMaterial.py is the reference): what the
// fundus reflects under any light, so no flash colour is baked in. Two texture reads: the material
// (albedo, vessel optical depth) and the relief (oxygenation, tangent normal), placed and decoded and
// shaded by retina.wesl `fundusRadiance`; two more, the fovea's vessel map at the surface and at its
// deep sheet, only round the fovea seen up close. The map is placed by position, not mesh UVs, so it
// holds whatever the mesh's topology. Two-sided, lit as an open surface: light through the pupil
// alone is out of scope.

import package::eye::clip::cutAway;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::oraSerrata::retinaShare;
import package::eye::retina::ORA_Z_MM;
import package::eye::retina::foveaCapillaries;
import package::eye::retina::fundusRadiance;
import package::eye::retina::retinaChart;
import package::eye::tissueWindow::tissueWindowDistance;
import package::eye::tissueWindow::tissueWindowOpenStop;
import package::eye::tissueWindow::tissueWindowOpens;
import package::lib::analyticSphere::UvGradients;

// While the OCT patch draws, the retina leaves it its disc round the pole: polar angle (radians)
// of its rim (`createRetinaDraw`). Off, the test compiles out.
override PATCH_HOLE: bool = false;
override PATCH_HOLE_PSI_RAD: f32 = 0.0;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  let footprintMm = length(fwidth(in.positionMm));
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let chart = retinaChart(in.positionMm);
  if (PATCH_HOLE && chart.psi < PATCH_HOLE_PSI_RAD) {
    discard;
  }
  // After the cheap tests: the window's path costs the most, and the hole round the patch is
  // where it is nearest. What the window opens is not drawn (tissueWindow.wesl).
  if (tissueWindowOpens(tissueWindowDistance(in.positionMm, tissueWindowOpenStop()))) {
    discard;
  }
  let gradients = UvGradients(dpdx(chart.uv), dpdy(chart.uv));
  let share = retinaShare(in.positionMm, ORA_Z_MM);
  let capillaries = foveaCapillaries(in.positionMm, chart, footprintMm);
  let view = in.positionMm - eye.cameraPosMm;
  return vec4<f32>(fundusRadiance(in.positionMm, chart, normalize(in.normal), view, gradients, share, capillaries), 1.0);
}
