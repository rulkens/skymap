// eyeBench/cell/ghostFragment.wesl — a context cell (the chain's neighbours) as a rim-only ghost of
// the membrane film in its type's colour: clear head-on, so a neighbour in front of the chain never
// veils it, an outline toward the silhouette, and no reflection, so no glint competes with the
// chain's own. Drawn and blended as membraneFragment.wesl's film, before it. Cut as tissueFragment.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::lib::math::PI;

override ALBEDO_R: f32;
override ALBEDO_G: f32;
override ALBEDO_B: f32;
// The cover is RIM_COVER * (1 - cos)^RIM_POWER: a third at the silhouette, none head-on [M].
const RIM_COVER: f32 = 0.35;
const RIM_POWER: f32 = 3.0;

@fragment
fn fs(in: EyeVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  let point = in.positionMm;
  if (dot(eye.clipPlane.xyz, point) > eye.clipPlane.w) {
    discard;
  }
  let normal = normalize(in.normal) * select(-1.0, 1.0, front);
  let view = normalize(point - eye.cameraPosMm);
  let cover = RIM_COVER * pow(1.0 - max(dot(-view, normal), 0.0), RIM_POWER);
  let albedo = vec3<f32>(ALBEDO_R, ALBEDO_G, ALBEDO_B);
  let tint = albedo / PI * diffuseIrradiance(point, normal, vec3<f32>(0.0));
  return vec4<f32>(cover * tint, cover);
}
