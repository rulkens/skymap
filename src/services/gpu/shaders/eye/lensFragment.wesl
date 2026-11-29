// eye/lensFragment.wesl — the crystalline lens, clear: drawn last, blended (premultiplied), back
// faces then front faces (`createLensDraw`), so what lies behind shows through. Each face adds its
// mirror-smooth reflection by Fresnel and half the body's faint yellow scattering (lensBody.wesl),
// whose opacity grows with the view's chord through an ellipsoid fitted to the mesh, cut to the
// kept side: where the cut is the ray's way in, the section (cutFaceFragment.wesl) takes the other
// half. A face the view enters by refracts it (aqueous to lens): out of that ellipsoid's far face
// the bent ray is traced on (refraction.wesl), and this face draws the far one and what lies past
// it, displaced, over the back-face draw. With the camera in the body (or the near plane cutting
// the face it would enter by) the far face traces the unbent view from the camera instead. Where
// the trace meets nothing it can shade, both faces keep the plain blend, so it is not displaced.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::lensBody::ellipsoidSpan;
import package::eye::lensBody::faceOpacity;
import package::eye::lensBody::keptSpan;
import package::eye::lensBody::lensBackFace;
import package::eye::lensBody::lensF0;
import package::eye::lensBody::lensMirror;
import package::eye::lensBody::lensScattered;
import package::eye::lensBody::lensTransmission;
import package::eye::optics::AQUEOUS_INDEX;
import package::eye::optics::LENS_INDEX;
import package::eye::optics::LENS_ROUGHNESS;
import package::eye::refraction::LensSight;
import package::eye::refraction::SIGHT_NONE;
import package::eye::refraction::Sight;
import package::eye::refraction::refracting;
import package::eye::refraction::sightFootprint;
import package::eye::refraction::sightRadiance;
import package::eye::refraction::sightThroughLens;
import package::eye::sclera::ROUGHNESS_PER_SPREAD;
import package::eye::tissue::schlick;

// Set per pipeline (`createLensDraw`): the mesh's bounds as an ellipsoid round the optical axis, mm.
override LENS_CENTRE_Z: f32 = -6.1;
override LENS_RADIUS: f32 = 4.5;
override LENS_HALF_THICKNESS: f32 = 1.85;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let entering = dot(outward, view) < 0.0;
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  let reflectance = schlick(lensF0(), max(dot(-view, normal), 0.0));
  let roughness = LENS_ROUGHNESS + ROUGHNESS_PER_SPREAD * length(fwidth(normal));
  let specular = reflectance * lensMirror(point, reflect(view, normal), roughness);
  let centre = vec3<f32>(0.0, 0.0, LENS_CENTRE_Z);
  let radii = vec3<f32>(LENS_RADIUS, LENS_RADIUS, LENS_HALF_THICKNESS);
  // From inside the body only the chord ahead of the camera scatters toward it.
  let body = ellipsoidSpan(eye.cameraPosMm, view, centre, radii);
  let kept = keptSpan(eye.cameraPosMm, view, vec2<f32>(max(body.x, 0.0), body.y));
  let chordOpacity = faceOpacity(kept.y - kept.x);
  let opacity = chordOpacity * (1.0 - reflectance);
  let scattered = lensScattered(point, normal);
  let face = vec4<f32>(specular + opacity * scattered, opacity);
  if (!refracting()) {
    return face;
  }
  // A far face with no entered face drawn in front of it: the camera is in the body, or the way in
  // lies outside the depth range (nearer than the near plane, or behind the camera), so the
  // front-face draw left this pixel to it.
  let wayIn = eye.viewProj * vec4<f32>(eye.cameraPosMm + view * body.x, 1.0);
  let fromCamera = !entering && body.x < body.y && (wayIn.z < 0.0 || wayIn.z > wayIn.w);
  var dir = refract(view, normal, AQUEOUS_INDEX / LENS_INDEX);
  var through = LensSight(Sight(SIGHT_NONE, point, dir), point, normal, 0.0);
  if (entering) {
    through = sightThroughLens(point, dir, centre, radii);
  } else if (fromCamera) {
    dir = view;
    through = sightThroughLens(eye.cameraPosMm + view * max(body.x, 0.0), view, centre, radii);
  }
  let footprint = sightFootprint(through.sight);
  if (through.sight.kind == SIGHT_NONE) {
    return face;
  }
  let far = lensBackFace(through.exit, dir, through.outward, through.spanMm);
  let beyond = lensTransmission(through.spanMm) * sightRadiance(through.sight, footprint);
  let seen = far.rgb + (1.0 - far.a) * beyond;
  // From the camera the near half of the scatter has no face: no mirror, no Fresnel loss.
  let near = select(face, vec4<f32>(chordOpacity * scattered, chordOpacity), fromCamera);
  return vec4<f32>(near.rgb + (1.0 - near.a) * seen, 1.0);
}
