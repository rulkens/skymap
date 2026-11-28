// eye/corneaFragment.wesl — the cornea front and everything seen through it, traced per pixel: a
// Fresnel mirror of the emitters on the tear film, and through it the view ray refracted at the
// front (the mesh), at the back conic and onto the iris (optics.wesl): its profile raised by the
// relief map, or past the front's join onto the pupil margin's roll or the lens (iris.wesl). Per
// pixel: two iris reads (relief, then colour where the relief puts the hit), one conic,
// IRIS_FIT_STEPS + 1 profile and 2 rest-radius lookups (one uniform read each), emitter tests in
// light.wesl, or under an environment one cube read for the mirror; one more iris read on roll
// pixels, and one more cube read past the join (the lens's mirror). Toward its rim the cornea turns
// into the limbus, ending in exactly the sclera's shading: one sclera map read, only inside the
// band (one cube read more).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::nearPresence;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::iris::PUPIL_RADIANCE;
import package::eye::iris::irisRadiance;
import package::eye::iris::irisSample;
import package::eye::iris::rimRadiance;
import package::eye::light::SCLERA_DIFFUSION_MM;
import package::eye::light::mirrorRadiance;
import package::eye::light::scleraDiffuse;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::eye::optics::intoAqueous;
import package::eye::optics::irisHit;
import package::eye::optics::rollJoinRadius;
import package::eye::optics::rollJoinZ;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraSampler;

// The opaque limbal band on the cornea front, by radius from the optical axis.
const LIMBUS_INNER_MM: f32 = 6.0;
const LIMBUS_OUTER_MM: f32 = 6.75;
// The angle's tissue, met by a ray past the back surface's edge or one that crosses the chamber
// over the iris: the limbal wall's inner face. Only light let in by the cornea reaches it, and the
// limbal band overhangs it, so what shows has diffused under the band's width: blue least.
const SCLERA_WHITE = vec3<f32>(0.70, 0.67, 0.62);
const ANGLE_LIGHT_SHARE: f32 = 0.15;
const ANGLE_TISSUE_ALBEDO = SCLERA_WHITE * ANGLE_LIGHT_SHARE * exp(-(LIMBUS_OUTER_MM - LIMBUS_INNER_MM) / SCLERA_DIFFUSION_MM);

// Set per pipeline. Near the camera (clip.wesl `nearPresence`) the cornea fades out over the inner
// parts' own draws, so passing through it brings them up rather than cutting from this trace to
// them: the opaque pass shades it where it is wholly present, the near pass (blended, after every
// other draw) where it fades.
override NEAR_PASS: bool = false;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  let presence = nearPresence(in.positionMm);
  if (cutAway(in.positionMm, in.clip.xy) || ((presence < 1.0) != NEAR_PASS)) {
    discard;
  }
  let normal = cutBevel(in.positionMm, normalize(in.normal));
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let reflectance = fresnelDielectric(clamp(dot(-view, normal), 0.0, 1.0), TEAR_INDEX);
  let ray = intoAqueous(in.positionMm, view, normal);

  // Everything with a derivative is taken here, in uniform control flow.
  let iris = irisSample(irisHit(ray.origin, ray.dir), ray.dir);
  let limbus = smoothstep(LIMBUS_INNER_MM, LIMBUS_OUTER_MM, length(in.positionMm.xy));
  let scleraUv = scleraMapUv(in.positionMm);
  let scleraUvDx = dpdx(scleraUv);
  let scleraUvDy = dpdy(scleraUv);
  let footprintMm = length(fwidth(in.positionMm));
  let spread = length(fwidth(normal));

  // Each side of the limbus blend is shaded only where it shows; most pixels need one of them.
  var clear = vec3<f32>(0.0);
  if (limbus < 1.0) {
    var behind = vec3<f32>(0.0);
    if (ray.crosses && cutAway(iris.point, in.clip.xy)) {
      // The cut took the iris there; the ray goes on into the eye's dark interior.
      behind = PUPIL_RADIANCE;
    } else if (!ray.crosses || iris.radiusMm >= eye.pupil.y) {
      behind = scleraDiffuse(in.positionMm, normal, normal, ANGLE_TISSUE_ALBEDO, 1.0);
    } else if (iris.profileRadiusMm < rollJoinRadius()) {
      // Front and roll meet at the join in position, normal and texel, so the switch needs no blend.
      let rimOrigin = ray.origin + ray.dir * ((rollJoinZ() - ray.origin.z) / ray.dir.z);
      behind = rimRadiance(rimOrigin, ray.dir, footprintMm, iris.gradients);
    } else {
      behind = irisRadiance(iris);
    }
    clear = (1.0 - reflectance) * behind + reflectance * mirrorRadiance(in.positionMm, reflect(view, normal));
  }
  var opaque = vec3<f32>(0.0);
  if (limbus > 0.0) {
    let texel = textureSampleGrad(scleraMap, scleraSampler, scleraUv, scleraUvDx, scleraUvDy);
    opaque = scleraRadiance(in.positionMm, normal, normal, view, texel, footprintMm, spread, 1.0);
  }
  return vec4<f32>(mix(clear, opaque, limbus), 1.0) * presence;
}
