// eye/retinaFragment.wesl — the retina, the bowl a cut opens to view, in its measured material
// (packages/eye-bench/scripts/README.md "Retina map"; retinaMaterial.py is the reference): what the
// fundus reflects under any light, so no flash colour is baked in. Two texture reads: the material
// (albedo, vessel optical depth) and the relief (oxygenation, tangent normal), placed and decoded by
// retina.wesl; two more, the fovea's vessel map at the surface and at its deep sheet, only round
// the fovea seen up close. The map is placed by position, not mesh UVs, so it holds whatever the
// mesh's topology. Two-sided, lit as an open surface: light through the pupil alone is out of scope.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::oraSerrata::retinaShare;
import package::eye::retina::CENTRE_Z_MM;
import package::eye::retina::ORA_Z_MM;
import package::eye::retina::foveaCapillaries;
import package::eye::retina::retinaChart;
import package::eye::retina::retinaMaterialMap;
import package::eye::retina::retinaReflectance;
import package::eye::retina::retinaRadiance;
import package::eye::retina::retinaReliefMap;
import package::eye::sclera::scleraSampler;

// Set per pipeline from eye/retina-material.json (`createRetinaDraw`).
override NORMAL_SCALE: f32 = 0.0;
// While the OCT patch draws, the retina leaves it its disc round the pole: polar angle (radians)
// of its rim (`createRetinaDraw`). Off, the test compiles out.
override PATCH_HOLE: bool = false;
override PATCH_HOLE_PSI_RAD: f32 = 0.0;

// A normal byte decodes as (byte - 128) / 127 · NORMAL_SCALE, here on unorm texels.
const NORMAL_ZERO: f32 = 128.0 / 255.0;
const NORMAL_UNIT: f32 = 127.0 / 255.0;
// Closer to the pole than this (radians), the map's squeeze has no limit to take.
const POLE_GUARD_RAD: f32 = 1e-4;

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
  let psi = chart.psi;
  let around = chart.around;
  let fromCentre = in.positionMm - vec3<f32>(0.0, 0.0, CENTRE_Z_MM);
  let material = textureSample(retinaMaterialMap, scleraSampler, chart.uv);
  let relief = textureSample(retinaReliefMap, scleraSampler, chart.uv);
  let share = retinaShare(in.positionMm, ORA_Z_MM);
  let reflectance = retinaReflectance(material, relief, share) * foveaCapillaries(in.positionMm, chart, footprintMm);

  // The relief's frame: N into the vitreous, t along increasing u, b = N x t. On the azimuthal map
  // dP/du runs along cos(phi) e_psi - sin(phi) (sin(psi) / psi) e_phi; laid into the mesh's own
  // tangent plane, the direction is right to under half a degree on this ellipsoid.
  let meshNormal = normalize(in.normal);
  let inward = select(meshNormal, -meshNormal, dot(meshNormal, fromCentre) > 0.0);
  let alongPsi = vec3<f32>(cos(psi) * around, sin(psi));
  let alongPhi = vec3<f32>(-around.y, around.x, 0.0);
  let squeeze = select(sin(psi) / psi, 1.0, psi < POLE_GUARD_RAD);
  let alongU = around.x * alongPsi - around.y * squeeze * alongPhi;
  let tangent = normalize(alongU - inward * dot(alongU, inward));
  let bitangent = cross(inward, tangent);
  let slope = (relief.gb - NORMAL_ZERO) / NORMAL_UNIT * NORMAL_SCALE * share;
  let lift = sqrt(max(1.0 - dot(slope, slope), 0.0));
  let shading = normalize(slope.x * tangent + slope.y * bitangent + lift * inward);
  // Seen from outside the bowl, the back face takes the mirrored normal.
  let view = in.positionMm - eye.cameraPosMm;
  let facing = cutBevel(in.positionMm, select(shading, -shading, dot(inward, view) > 0.0));

  return vec4<f32>(retinaRadiance(in.positionMm, facing, reflectance), 1.0);
}
