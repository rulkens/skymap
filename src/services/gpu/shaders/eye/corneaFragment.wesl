// eye/corneaFragment.wesl — the cornea front and everything seen through it, traced per pixel: a
// Fresnel mirror of the emitters on the tear film, and through it the view ray refracted at the
// front (the mesh), at the back conic and onto the iris (optics.wesl): its profile raised by the
// relief map, or past the front's join onto the pupil margin's roll or the lens. Per pixel: two
// iris reads (relief, then colour where the relief puts the hit), one conic, IRIS_FIT_STEPS + 1
// profile and 2 rest-radius lookups (one uniform read each), emitter tests in light.wesl, or under
// an environment one cube read for the mirror; one more iris read on roll pixels, and one more cube
// read past the join (the lens's mirror). Toward its rim the cornea turns into the limbus, ending
// in exactly the sclera's shading: one sclera map read, only inside the band (one cube read more).

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::optics::AQUEOUS_INDEX;
import package::eye::optics::CORNEA_BACK_EDGE_MM;
import package::eye::optics::CORNEA_INDEX;
import package::eye::optics::PUPIL_RADIUS_REST_MM;
import package::eye::optics::LENS_INDEX;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::corneaBackHit;
import package::eye::optics::corneaBackNormal;
import package::eye::optics::fresnelDielectric;
import package::eye::optics::irisFront;
import package::eye::optics::irisHit;
import package::eye::optics::irisRestRadius;
import package::eye::optics::leaveCornea;
import package::eye::optics::lensFrontHit;
import package::eye::optics::lensFrontNormal;
import package::eye::optics::rollHit;
import package::eye::optics::rollJoinRadius;
import package::eye::optics::rollJoinZ;
import package::eye::optics::rollNormal;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::light::mirrorRadiance;
import package::eye::light::SCLERA_DIFFUSION_MM;
import package::eye::light::scleraDiffuse;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraSampler;
import package::lib::math::PI;

@group(0) @binding(1) var irisMap: texture_2d<f32>;
@group(0) @binding(2) var irisSampler: sampler;

// The iris texture's rows run linearly in radius from the photo's pupil edge to its visible
// iris edge (iris_unwrap.py), stretched here from the rest pupil to the model's root; its
// columns run clockwise as photographed, hence the negated angle below.
// Its alpha is the relief over the profile (deriveIrisRelief.py; parity test):
// height = (alpha · 255 - ZERO) / 255 · RANGE.
const IRIS_RELIEF_RANGE_MM: f32 = 0.34;
const IRIS_RELIEF_ZERO: f32 = 128.0;
// The parallax step divides by the ray's depth rate; this floor bounds the shift at grazing rays.
const IRIS_PARALLAX_MIN_DEPTH_RATE: f32 = 0.4;
// The step reads the relief over this many pixels' footprint (4 mips coarser; 0.06 mm radially
// close up): a shift that follows every fibre would smear the photo into wobbling strokes, while
// the crypts and the collarette, whose parallax shows, survive it.
const IRIS_PARALLAX_BLUR: f32 = 16.0;
// The photo already holds the shading of its own light on this relief, and the stroma is
// translucent, so the relief tilts the shading normal by only this fraction of its slope.
const IRIS_RELIEF_SHADING: f32 = 0.3;
// Steeper relief than this is a derivative across a discontinuity, not the stroma.
const IRIS_RELIEF_MAX_SLOPE: f32 = 1.5;
// Past the texture lies the iris root, which the limbus also shades from the light.
const IRIS_ROOT_SHADE_START_MM: f32 = 5.1;
const IRIS_ROOT_SHADE_END_MM: f32 = 6.4;
const IRIS_ROOT_SHADE: f32 = 0.3;
const IRIS_WRAP = vec3<f32>(0.15);
// Light reaching the iris crosses the tear film and both cornea surfaces.
const CORNEA_TRANSMISSION: f32 = 0.96;
// Seen through the pupil: the dark interior with a trace of red fundus glow.
const PUPIL_RADIANCE = vec3<f32>(0.004, 0.0015, 0.0012);
// The pupillary ruff, the pigment epithelium curling round the margin's back: near-black brown.
const PUPIL_RUFF_ALBEDO = vec3<f32>(0.03, 0.018, 0.012);
// Stroma gives way to ruff below the roll's waist, over this fraction of the tube radius.
const PUPIL_RUFF_BLEND: f32 = 0.35;
// The relief and its parallax fade out over this many tube radii outward of the roll's join:
// the roll itself is drawn smooth, its texture carried over from the front's.
const IRIS_RELIEF_FADE_TUBES: f32 = 1.5;
// How much of the dilated tissue's thickening (its area ratio) the relief takes up.
const IRIS_RELIEF_BUNCHING: f32 = 0.5;
// The lens capsule is no optical mirror: its reflection (Purkinje III) is blurred this much (rad).
const LENS_ROUGHNESS: f32 = 0.03;
// The opaque limbal band on the cornea front, by radius from the optical axis.
const LIMBUS_INNER_MM: f32 = 6.0;
const LIMBUS_OUTER_MM: f32 = 6.75;
// The angle's tissue, met by a ray past the back surface's edge or one that crosses the chamber
// over the iris: the limbal wall's inner face. Only light let in by the cornea reaches it, and the
// limbal band overhangs it, so what shows has diffused under the band's width: blue least.
const SCLERA_WHITE = vec3<f32>(0.70, 0.67, 0.62);
const ANGLE_LIGHT_SHARE: f32 = 0.15;
const ANGLE_TISSUE_ALBEDO = SCLERA_WHITE * ANGLE_LIGHT_SHARE * exp(-(LIMBUS_OUTER_MM - LIMBUS_INNER_MM) / SCLERA_DIFFUSION_MM);

fn irisRelief(texel: vec4<f32>) -> f32 {
  return (texel.a * 255.0 - IRIS_RELIEF_ZERO) * (IRIS_RELIEF_RANGE_MM / 255.0);
}

// The map's texel for a point of the iris whose tissue sat at `restMm` (`irisRestRadius`).
fn irisTextureUv(point: vec3<f32>, restMm: f32) -> vec2<f32> {
  let row = (restMm - PUPIL_RADIUS_REST_MM) / (eye.pupil.y - PUPIL_RADIUS_REST_MM);
  return vec2<f32>(fract(-atan2(point.y, point.x) / (2.0 * PI)), clamp(row, 0.0, 1.0));
}

// What a ray past the front's join meets (`origin` on the join's height, inside it): the
// margin's roll if it gets there before the lens, else the dark interior and the lens front's dim
// mirror of the windows. `footprintMm` softens the roll's silhouette over a pixel; the texture
// gradients are the front's, so the roll's read is as sharp as the front's where they meet.
fn rimRadiance(origin: vec3<f32>, dir: vec3<f32>, footprintMm: f32, textureDx: vec2<f32>, textureDy: vec2<f32>) -> vec3<f32> {
  let lensAlong = lensFrontHit(origin, dir);
  let lensPoint = origin + dir * lensAlong;
  let lensNormal = lensFrontNormal(lensPoint);
  let mirrored = reflect(dir, lensNormal);
  let lensReflectance = fresnelDielectric(max(dot(-dir, lensNormal), 0.0), LENS_INDEX / AQUEOUS_INDEX);
  let outward = leaveCornea(lensPoint, mirrored);
  let purkinje = select(vec3<f32>(0.0), glossyRadiance(lensPoint, outward, LENS_ROUGHNESS), dot(outward, outward) > 0.5);
  let interior = PUPIL_RADIANCE + (lensReflectance * CORNEA_TRANSMISSION) * purkinje;

  let lensLimit = select(1e3, lensAlong + footprintMm, lensAlong > 0.0);
  let roll = rollHit(origin, dir, lensLimit);
  let rollCover = select(0.0, saturate(1.0 - roll.y / footprintMm) * saturate((lensLimit - roll.x) / footprintMm - 0.5), roll.x >= 0.0);
  if (rollCover <= 0.0) {
    return interior;
  }
  let rollPoint = origin + dir * roll.x;
  // The photo saw the roll from the front, so the roll reads the texture by its own radius, as
  // the front does: continuous over the join, stretched only at the waist where the ruff starts.
  let stroma = textureSampleGrad(irisMap, irisSampler,
    irisTextureUv(rollPoint, irisRestRadius(length(rollPoint.xy)).x), textureDx, textureDy).rgb;
  let downRoll = (rollPoint.z - eye.irisMargin.x) / eye.irisMargin.y;
  let rollAlbedo = mix(PUPIL_RUFF_ALBEDO, stroma, smoothstep(-PUPIL_RUFF_BLEND, 0.0, downRoll));
  let rollRadiance = rollAlbedo / PI * diffuseIrradiance(rollPoint, rollNormal(rollPoint), IRIS_WRAP) * CORNEA_TRANSMISSION;
  return mix(interior, rollRadiance, rollCover);
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  let normal = normalize(in.normal);
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let reflectance = fresnelDielectric(clamp(dot(-view, normal), 0.0, 1.0), TEAR_INDEX);

  let inCornea = refract(view, normal, 1.0 / CORNEA_INDEX);
  let backAlong = corneaBackHit(in.positionMm, inCornea);
  let backPoint = in.positionMm + inCornea * max(backAlong, 0.0);
  let inAqueous = refract(inCornea, corneaBackNormal(backPoint), CORNEA_INDEX / AQUEOUS_INDEX);
  // A miss past the back edge, total internal reflection (refract gives 0) or a ray skimming the
  // iris all end in the angle's tissue.
  let crossesAqueous = backAlong > 0.0 && length(backPoint.xy) < CORNEA_BACK_EDGE_MM && inAqueous.z < -0.05;
  let rayDir = select(vec3<f32>(0.0, 0.0, -1.0), inAqueous, crossesAqueous);
  let profilePoint = irisHit(backPoint, rayDir);

  // Everything with a derivative is taken here, in uniform control flow. The mip footprint is the
  // profile hit's: the parallax shift's own derivatives would blow up where the relief is steep.
  // Where u wraps from 1 to 0 its seam-free twin `turn` stands in.
  let turn = -atan2(profilePoint.y, profilePoint.x) / (2.0 * PI);
  let profileRadius = length(profilePoint.xy);
  let profileRest = irisRestRadius(profileRadius);
  let profileUv = irisTextureUv(profilePoint, profileRest.x);
  let columnDx = select(dpdx(profileUv.x), dpdx(turn), abs(dpdx(turn)) < abs(dpdx(profileUv.x)));
  let columnDy = select(dpdy(profileUv.x), dpdy(turn), abs(dpdy(turn)) < abs(dpdy(profileUv.x)));
  let textureDx = vec2<f32>(columnDx, dpdx(profileUv.y));
  let textureDy = vec2<f32>(columnDy, dpdy(profileUv.y));
  // Parallax: the relief under the profile hit says how far back along the ray the raised
  // surface meets it; colour and the shading relief are read there. The relief fades to nothing
  // at the roll's join and thickens where a wide pupil bunches the tissue up.
  let join = rollJoinRadius();
  let reliefScale = smoothstep(join, join + IRIS_RELIEF_FADE_TUBES * eye.irisMargin.y, profileRadius)
    * mix(1.0, profileRest.y, IRIS_RELIEF_BUNCHING);
  let lift = reliefScale * irisRelief(textureSampleGrad(irisMap, irisSampler, profileUv,
    textureDx * IRIS_PARALLAX_BLUR, textureDy * IRIS_PARALLAX_BLUR));
  let irisPoint = profilePoint + rayDir * (lift / min(rayDir.z, -IRIS_PARALLAX_MIN_DEPTH_RATE));
  let irisRadius = length(irisPoint.xy);
  let irisRest = irisRestRadius(irisRadius).x;
  let irisTexel = textureSampleGrad(irisMap, irisSampler, irisTextureUv(irisPoint, irisRest), textureDx, textureDy);
  // The relief's slope (dz per mm in x and y) from its screen derivatives, through the inverse of
  // the screen-to-iris Jacobian; a tiny determinant (a degenerate footprint) gives no relief.
  let relief = reliefScale * irisRelief(irisTexel);
  let reliefDx = dpdxFine(relief);
  let reliefDy = dpdyFine(relief);
  let pointDx = dpdxFine(irisPoint.xy);
  let pointDy = dpdyFine(irisPoint.xy);
  let jacobian = pointDx.x * pointDy.y - pointDx.y * pointDy.x;
  let rawSlope = vec2<f32>(reliefDx * pointDy.y - reliefDy * pointDx.y, reliefDy * pointDx.x - reliefDx * pointDy.x)
    / select(jacobian, 1.0, abs(jacobian) < 1e-12);
  let reliefSlope = select(rawSlope * min(1.0, IRIS_RELIEF_MAX_SLOPE / max(length(rawSlope), 1e-6)), vec2<f32>(0.0), abs(jacobian) < 1e-12);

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
    if (!crossesAqueous || irisRadius >= eye.pupil.y) {
      behind = scleraDiffuse(in.positionMm, normal, normal, ANGLE_TISSUE_ALBEDO);
    } else if (profileRadius < join) {
      // Front and roll meet at the join in position, normal and texel, so the switch needs no blend.
      let rimOrigin = backPoint + rayDir * ((rollJoinZ() - backPoint.z) / rayDir.z);
      behind = rimRadiance(rimOrigin, rayDir, footprintMm, textureDx, textureDy);
    } else {
      let profileSlope = irisFront(irisRadius).y * irisPoint.xy / max(irisRadius, 1e-3);
      let irisNormal = normalize(vec3<f32>(-(profileSlope + IRIS_RELIEF_SHADING * reliefSlope), 1.0));
      let rootShade = mix(1.0, IRIS_ROOT_SHADE, smoothstep(IRIS_ROOT_SHADE_START_MM, IRIS_ROOT_SHADE_END_MM, irisRadius));
      behind = irisTexel.rgb / PI * diffuseIrradiance(irisPoint, irisNormal, IRIS_WRAP) * (CORNEA_TRANSMISSION * rootShade);
    }
    clear = (1.0 - reflectance) * behind + reflectance * mirrorRadiance(in.positionMm, reflect(view, normal));
  }
  var opaque = vec3<f32>(0.0);
  if (limbus > 0.0) {
    let texel = textureSampleGrad(scleraMap, scleraSampler, scleraUv, scleraUvDx, scleraUvDy);
    opaque = scleraRadiance(in.positionMm, normal, normal, view, texel, footprintMm, spread);
  }
  return vec4<f32>(mix(clear, opaque, limbus), 1.0);
}
