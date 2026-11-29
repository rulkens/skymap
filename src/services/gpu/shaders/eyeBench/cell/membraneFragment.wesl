// eyeBench/cell/membraneFragment.wesl — the ganglion cell's body membrane as a thin wet film you
// see into: a faint tint that thickens toward the silhouette (its path through the film grows as
// 1 / cos) and the film's Fresnel reflection of the eye's light, premultiplied over what lies
// behind. Drawn after the opaque parts, depth tested but unwritten, back faces in one pipeline and
// then front faces in another, so on the body's convex shell the far wall lies under the near
// one; where a fold overlaps itself its faces blend in mesh order. Cut as tissueFragment.wesl.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::lib::math::PI;

override ALBEDO_R: f32;
override ALBEDO_G: f32;
override ALBEDO_B: f32;
// The tint's cover seen head-on [M]; a lipid bilayer is clear, this only shows where it is.
override HEAD_ON_COVER: f32 = 0.05;
// The Fresnel reflection's share: all of it on a cell's own membrane, less on a context cell.
override REFLECTION: f32 = 1.0;
// Above 0, the cover is HEAD_ON_COVER * (1 - cos)^RIM_POWER instead: an outline, clear head-on (a
// context cell's ghost). 0 keeps the film; the select folds at pipeline creation either way.
override RIM_POWER: f32 = 0.0;
// Floors the cosine, so a silhouette's path stays finite and its cover under 1.
const GRAZING_COS: f32 = 0.08;
// The film's blur, radians: wet and smooth [M].
const FILM_ROUGHNESS: f32 = 0.06;

@fragment
fn fs(in: EyeVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  let point = in.positionMm;
  if (dot(eye.clipPlane.xyz, point) > eye.clipPlane.w) {
    discard;
  }
  let normal = normalize(in.normal) * select(-1.0, 1.0, front);
  let view = normalize(point - eye.cameraPosMm);
  let cosine = max(dot(-view, normal), GRAZING_COS);
  let film = 1.0 - pow(1.0 - HEAD_ON_COVER, 1.0 / cosine);
  let cover = select(film, HEAD_ON_COVER * pow(1.0 - cosine, RIM_POWER), RIM_POWER > 0.0);
  let reflectance = REFLECTION * fresnelDielectric(cosine, TEAR_INDEX);
  let albedo = vec3<f32>(ALBEDO_R, ALBEDO_G, ALBEDO_B);
  let tint = albedo / PI * diffuseIrradiance(point, normal, vec3<f32>(0.0));
  let reflection = glossyRadiance(point, reflect(view, normal), FILM_ROUGHNESS);
  // The reflection adds over the light the film lets through, which it takes from what is behind.
  let alpha = cover + (1.0 - cover) * reflectance;
  return vec4<f32>(cover * tint + reflectance * reflection, alpha);
}
