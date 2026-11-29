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
import package::eye::tissueWindow::tissueWindowCover;
import package::eye::tissueWindow::tissueWindowCoverStop;
import package::eye::tissueWindow::tissueWindowDistance;
import package::eye::tissueWindow::tissueWindowOpen;
import package::eye::tissueWindow::tissueWindowOpenStop;
import package::eye::tissueWindow::tissueWindowOpens;
import package::eye::tissueWindow::tissueWindowSampleMask;
import package::lib::analyticSphere::UvGradients;

// While the OCT patch draws, the retina leaves it its disc round the pole: polar angle (radians)
// of its rim (`createRetinaDraw`). Off, the test compiles out.
override PATCH_HOLE: bool = false;
override PATCH_HOLE_PSI_RAD: f32 = 0.0;
// Where the see-through window opens it (tissueWindow.wesl), or the rest.
override WINDOW_PASS: bool = false;
// CANDIDATE: the screen door's sample count (`fsScreenDoor`, tissueWindow.wesl).
override SAMPLE_COUNT: u32 = 4u;

// The fundus radiance here and how much of the pixel it covers: the window's cover in the
// see-through pass or, `screenDoor`, the one opaque pass; else whole (windowed fragments dropped).
fn retinaShade(in: EyeVertexOut, screenDoor: bool) -> vec4<f32> {
  let footprintMm = length(fwidth(in.positionMm));
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let chart = retinaChart(in.positionMm);
  if (PATCH_HOLE && chart.psi < PATCH_HOLE_PSI_RAD) {
    discard;
  }
  // After the cheap tests: the window's path costs the most, and the hole round the patch is
  // where it is nearest.
  let covers = WINDOW_PASS || screenDoor;
  let windowMm = tissueWindowDistance(in.positionMm, select(tissueWindowOpenStop(), tissueWindowCoverStop(false), covers));
  let windowed = tissueWindowOpens(windowMm);
  if (!screenDoor && windowed != WINDOW_PASS) {
    discard;
  }
  let gradients = UvGradients(dpdx(chart.uv), dpdy(chart.uv));
  let share = retinaShare(in.positionMm, ORA_Z_MM);
  let capillaries = foveaCapillaries(in.positionMm, chart, footprintMm);
  let view = in.positionMm - eye.cameraPosMm;
  let radiance = fundusRadiance(in.positionMm, chart, normalize(in.normal), view, gradients, share, capillaries);
  return vec4<f32>(radiance, select(1.0, tissueWindowCover(tissueWindowOpen(windowMm)), covers && windowed));
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  let shade = retinaShade(in, false);
  if (WINDOW_PASS) {
    return vec4<f32>(shade.rgb * shade.a, shade.a);
  }
  return vec4<f32>(shade.rgb, 1.0);
}

struct ScreenDoorOut {
  @location(0) colour: vec4<f32>,
  @builtin(sample_mask) mask: u32,
};

@fragment
fn fsScreenDoor(in: EyeVertexOut) -> ScreenDoorOut {
  let shade = retinaShade(in, true);
  let mask = tissueWindowSampleMask(shade.a, in.clip.xy, 0u, SAMPLE_COUNT);
  if (mask == 0u) {
    discard;
  }
  return ScreenDoorOut(vec4<f32>(shade.rgb, 1.0), mask);
}
