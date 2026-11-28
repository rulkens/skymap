// eye/retinaFragment.wesl — the retina, the bowl a cut opens to view, in its measured material
// (packages/eye-bench/scripts/README.md "Retina map"; retinaMaterial.py is the reference): what the
// fundus reflects under any light, so no flash colour is baked in. Two texture reads: the material
// (albedo, vessel optical depth) and the relief (oxygenation, tangent normal). The map is placed by
// position, not mesh UVs, so it holds whatever the mesh's topology. Two-sided, lit as an open
// surface: light through the pupil alone is out of scope.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::oraSerrata::ORA_ALBEDO;
import package::eye::oraSerrata::retinaShare;
import package::eye::sclera::scleraSampler;
import package::lib::math::PI;

@group(0) @binding(7) var retinaMaterialMap: texture_2d<f32>;
@group(0) @binding(8) var retinaReliefMap: texture_2d<f32>;

// Set per pipeline from eye/retina-material.json (`createRetinaDraw`), the bake's own numbers.
override ALBEDO_SCALE_R: f32 = 1.0;
override ALBEDO_SCALE_G: f32 = 1.0;
override ALBEDO_SCALE_B: f32 = 1.0;
override DEPTH_MAX: f32 = 1.0;
override NORMAL_SCALE: f32 = 0.0;
override OXY_R: f32 = 0.0;
override OXY_G: f32 = 0.0;
override OXY_B: f32 = 0.0;
override DEOXY_R: f32 = 0.0;
override DEOXY_G: f32 = 0.0;
override DEOXY_B: f32 = 0.0;
override CENTRE_Z_MM: f32 = 0.0;
override EDGE_PSI_RAD: f32 = 1.0;
// The ora serrata's seam, mm (`oraSerrataZMm`): in front of its scalloped edge this is pars plana.
override ORA_Z_MM: f32 = -9.0;

// A normal byte decodes as (byte - 128) / 127 · NORMAL_SCALE, here on unorm texels.
const NORMAL_ZERO: f32 = 128.0 / 255.0;
const NORMAL_UNIT: f32 = 127.0 / 255.0;
// Closer to the pole than this (mm off the axis, radians), a point has no direction round it.
const AXIS_GUARD_MM: f32 = 1e-6;
const POLE_GUARD_RAD: f32 = 1e-4;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  // The bake's projection: azimuthal equidistant about the ellipsoid centre from the back pole
  // (-z); +x right and +y up seen from inside, v = 0 the top row.
  let fromCentre = in.positionMm - vec3<f32>(0.0, 0.0, CENTRE_Z_MM);
  let across = length(fromCentre.xy);
  let psi = atan2(across, -fromCentre.z);
  let around = select(fromCentre.xy / across, vec2<f32>(1.0, 0.0), across < AXIS_GUARD_MM);
  let uv = vec2<f32>(0.5) + 0.5 * (psi / EDGE_PSI_RAD) * vec2<f32>(around.x, -around.y);
  let material = textureSample(retinaMaterialMap, scleraSampler, uv);
  let relief = textureSample(retinaReliefMap, scleraSampler, uv);

  // The texture is sRGB-decoded by its format; s = 1 artery, 0 vein.
  let albedo = material.rgb * vec3<f32>(ALBEDO_SCALE_R, ALBEDO_SCALE_G, ALBEDO_SCALE_B);
  let absorbance = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), relief.r);
  let share = retinaShare(in.positionMm, ORA_Z_MM);
  let reflectance = mix(ORA_ALBEDO, albedo * exp(-material.a * DEPTH_MAX * absorbance), share);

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

  let radiance = reflectance / PI * diffuseIrradiance(in.positionMm, facing, vec3<f32>(0.0));
  return vec4<f32>(radiance, 1.0);
}
