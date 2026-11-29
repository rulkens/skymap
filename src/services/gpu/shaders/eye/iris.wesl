// eye/iris.wesl — the iris as the cornea fragment sees it through the aqueous (the iris mesh too,
// irisFragment.wesl, by the same reads), and what lies past the front's join: the pupil margin's
// roll, the dark interior and the lens's dim mirror. The map's
// rows run linearly in radius from the photo's pupil edge to its visible iris edge
// (iris_unwrap.py), stretched here from the rest pupil to the model's root; its columns run
// clockwise as photographed, hence the negated angle. Its alpha is the relief over the profile
// (deriveIrisRelief.py; parity test): height = (alpha · 255 - ZERO) / 255 · RANGE.

import package::eye::io::eye;
import package::eye::light::LUMINANCE_WEIGHTS;
import package::eye::light::glossyRadiance;
import package::eye::light::keyLight;
import package::eye::light::splitIrradiance;
import package::eye::optics::AQUEOUS_INDEX;
import package::eye::optics::BEYOND_EYE_MM;
import package::eye::optics::LENS_INDEX;
import package::eye::optics::ON_AXIS_MM;
import package::eye::optics::PUPIL_EDGE_REACH_MM;
import package::eye::optics::PUPIL_RADIUS_REST_MM;
import package::eye::optics::PupilEdge;
import package::eye::optics::enterCornea;
import package::eye::optics::fresnelDielectric;
import package::eye::optics::irisFront;
import package::eye::optics::irisRestRadius;
import package::eye::optics::leaveCornea;
import package::eye::optics::leaveCorneaGrazing;
import package::eye::optics::lensFrontHit;
import package::eye::optics::lensFrontNormal;
import package::eye::optics::rollArcMm;
import package::eye::optics::rollHit;
import package::eye::optics::rollJoinRadius;
import package::eye::optics::rollNormal;
import package::eye::optics::rollRestRadius;
import package::lib::analyticSphere::UvGradients;
import package::lib::math::PI;
import package::lib::math::TAU;

@group(0) @binding(1) var irisMap: texture_2d<f32>;
@group(0) @binding(2) var irisSampler: sampler;

const IRIS_RELIEF_RANGE_MM: f32 = 0.34;
const IRIS_RELIEF_ZERO: f32 = 128.0;
// The relief's highest point (alpha 255): past where a ray to the light clears it, nothing shades.
const IRIS_RELIEF_TOP_MM: f32 = (255.0 - IRIS_RELIEF_ZERO) * (IRIS_RELIEF_RANGE_MM / 255.0);
// Relief reads of the shadow march, each filtered over its own stretch toward the light.
const IRIS_SHADOW_TAPS: i32 = 3;
// A light within this (sine) of the axis has no direction across the iris to march in.
const IRIS_SHADOW_OVERHEAD: f32 = 1e-4;
// No light in the scenes is smaller than the sun's disc (rad), which also keeps the edge finite.
const SUN_RADIUS_RAD: f32 = 0.00465;
// The parallax step divides by the ray's depth rate; this floor bounds the shift at grazing rays.
const IRIS_PARALLAX_MIN_DEPTH_RATE: f32 = 0.4;
// The step reads the relief over this many pixels' footprint (4 mips coarser; 0.06 mm radially
// close up): a shift that follows every fibre would smear the photo into wobbling strokes, while
// the crypts and the collarette, whose parallax shows, survive it.
const IRIS_PARALLAX_BLUR: f32 = 16.0;
// The stroma is translucent, so the relief tilts the shading normal by only this fraction of its
// slope. The map's RGB is divided by this shading under the photo's own light (deriveIrisRelief.py,
// parity test): rebuild the map when it or the shadow march changes.
const IRIS_RELIEF_SHADING: f32 = 0.3;
// Steeper relief than this is a derivative across a discontinuity, not the stroma; below the
// floor a slope has no direction to clamp along.
const IRIS_RELIEF_MAX_SLOPE: f32 = 1.5;
const IRIS_RELIEF_FLAT_SLOPE: f32 = 1e-6;
// A screen-to-iris Jacobian below this (mm² per px²) is a degenerate footprint: no relief.
const IRIS_DEGENERATE_FOOTPRINT_MM2: f32 = 1e-12;
// The relief and its parallax fade out over this many tube radii outward of the roll's join:
// the roll itself is drawn smooth, its texture carried over from the front's.
const IRIS_RELIEF_FADE_TUBES: f32 = 1.5;
// How much of the dilated tissue's thickening (its area ratio) the relief takes up.
const IRIS_RELIEF_BUNCHING: f32 = 0.5;
// Past the texture lies the iris root, which the limbus also shades from the light.
const IRIS_ROOT_SHADE_START_MM: f32 = 5.1;
const IRIS_ROOT_SHADE_END_MM: f32 = 6.4;
const IRIS_ROOT_SHADE: f32 = 0.3;
const IRIS_WRAP = vec3<f32>(0.15);
// Light reaching the iris crosses the tear film and both cornea surfaces.
const CORNEA_TRANSMISSION: f32 = 0.96;
// Seen through the pupil: the dark interior with a trace of red fundus glow.
const PUPIL_RADIANCE = vec3<f32>(0.004, 0.0015, 0.0012);
// The pupil's edge is the photo's own innermost ring used as a height map: the linear luminance of
// mip 5's first row (the map's rows 0-31, the 0.12 mm of stroma round the photo's pupil; 128
// columns, 0.1 mm apart round the rest pupil), over its mean and twice its spread there
// (measured off iris-polar-relief.png), clamped, times PUPIL_EDGE_REACH_MM (optics.wesl).
const PUPIL_EDGE_ROW: f32 = 0.015625;
const PUPIL_EDGE_LEVEL: f32 = 5.0;
const PUPIL_EDGE_COLUMNS: f32 = 128.0;
const PUPIL_EDGE_LUMINANCE_MEAN: f32 = 0.081;
const PUPIL_EDGE_LUMINANCE_SPAN: f32 = 0.101;
// The lens capsule is no optical mirror: its reflection (Purkinje III) is blurred this much (rad).
const LENS_ROUGHNESS: f32 = 0.03;

// The iris where the view ray meets its relief.
struct IrisSample {
  point: vec3<f32>,
  radiusMm: f32,
  texel: vec4<f32>,
  // dz per mm in x and y, clamped to IRIS_RELIEF_MAX_SLOPE.
  reliefSlope: vec2<f32>,
  // Where the ray met the smooth profile, before the relief: what decides front or roll.
  profileRadiusMm: f32,
  // The profile hit's texture footprint: the parallax shift's own would blow up on steep relief.
  gradients: UvGradients,
  // What the relief is multiplied by there (`irisSample`): 0 inward of the roll's join.
  reliefScale: f32,
};

fn irisRelief(texel: vec4<f32>) -> f32 {
  return (texel.a * 255.0 - IRIS_RELIEF_ZERO) * (IRIS_RELIEF_RANGE_MM / 255.0);
}

// The map's texel for a point of the iris whose tissue sat at `restMm` (`irisRestRadius`).
fn irisTextureUv(point: vec3<f32>, restMm: f32) -> vec2<f32> {
  let row = (restMm - PUPIL_RADIUS_REST_MM) / (eye.pupil.y - PUPIL_RADIUS_REST_MM);
  return vec2<f32>(fract(-atan2(point.y, point.x) / TAU), clamp(row, 0.0, 1.0));
}

// The texture footprint at `uv`, the texel of `point`. Where u wraps from 1 to 0 its seam-free
// twin `turn` stands in. Takes derivatives: call in uniform control flow.
fn irisUvGradients(point: vec3<f32>, uv: vec2<f32>) -> UvGradients {
  let turn = -atan2(point.y, point.x) / TAU;
  let columnDx = select(dpdx(uv.x), dpdx(turn), abs(dpdx(turn)) < abs(dpdx(uv.x)));
  let columnDy = select(dpdy(uv.x), dpdy(turn), abs(dpdy(turn)) < abs(dpdy(uv.x)));
  return UvGradients(vec2<f32>(columnDx, dpdx(uv.y)), vec2<f32>(columnDy, dpdy(uv.y)));
}

// The iris along an aqueous ray `dir` that met the smooth profile at `profilePoint`. Parallax:
// the relief there says how far back along the ray the raised surface meets it; colour and the
// shading relief are read there. The relief fades to nothing at the roll's join and thickens
// where a wide pupil bunches the tissue up. Takes derivatives: call in uniform control flow.
fn irisSample(profilePoint: vec3<f32>, dir: vec3<f32>) -> IrisSample {
  let profileRadius = length(profilePoint.xy);
  let profileRest = irisRestRadius(profileRadius);
  let profileUv = irisTextureUv(profilePoint, profileRest.radiusMm);
  let gradients = irisUvGradients(profilePoint, profileUv);
  let join = rollJoinRadius();
  let reliefScale = smoothstep(join, join + IRIS_RELIEF_FADE_TUBES * eye.irisMargin.y, profileRadius)
    * mix(1.0, profileRest.bunching, IRIS_RELIEF_BUNCHING);
  let lift = reliefScale * irisRelief(textureSampleGrad(irisMap, irisSampler, profileUv,
    gradients.ddx * IRIS_PARALLAX_BLUR, gradients.ddy * IRIS_PARALLAX_BLUR));
  let point = profilePoint + dir * (lift / min(dir.z, -IRIS_PARALLAX_MIN_DEPTH_RATE));
  let radius = length(point.xy);
  let texel = textureSampleGrad(irisMap, irisSampler, irisTextureUv(point, irisRestRadius(radius).radiusMm),
    gradients.ddx, gradients.ddy);
  // The relief's slope from its screen derivatives, through the inverse of the screen-to-iris
  // Jacobian.
  let relief = reliefScale * irisRelief(texel);
  let reliefDx = dpdxFine(relief);
  let reliefDy = dpdyFine(relief);
  let pointDx = dpdxFine(point.xy);
  let pointDy = dpdyFine(point.xy);
  let jacobian = pointDx.x * pointDy.y - pointDx.y * pointDy.x;
  let degenerate = abs(jacobian) < IRIS_DEGENERATE_FOOTPRINT_MM2;
  let rawSlope = vec2<f32>(reliefDx * pointDy.y - reliefDy * pointDx.y, reliefDy * pointDx.x - reliefDx * pointDy.x)
    / select(jacobian, 1.0, degenerate);
  let slope = select(rawSlope * min(1.0, IRIS_RELIEF_MAX_SLOPE / max(length(rawSlope), IRIS_RELIEF_FLAT_SLOPE)), vec2<f32>(0.0), degenerate);
  return IrisSample(point, radius, texel, slope, profileRadius, gradients, reliefScale);
}

// The iris front's radiance, its photo lit on the profile's normal tilted by a share of the relief.
fn irisRadiance(iris: IrisSample) -> vec3<f32> {
  let profileSlope = irisFront(iris.radiusMm).slope * iris.point.xy / max(iris.radiusMm, ON_AXIS_MM);
  let normal = normalize(vec3<f32>(-(profileSlope + IRIS_RELIEF_SHADING * iris.reliefSlope), 1.0));
  return stromaRadiance(iris.point, normal, iris.texel.rgb * irisRootShade(iris.radiusMm), reliefVisibility(iris));
}

// The stroma at `point`, facing unit `normal`, for the trace and the iris mesh alike, its key light
// dimmed to `keyVisibility` (`reliefVisibility`). Under a flat interface it would take the outside
// cosine round the interface's normal; under the cornea, round
// the outside direction the cornea turns `normal` to, which off the axis swings across the pupil (at
// the root, to the horizon): side light brightens the far side's crescent and leaves the near side
// in the limbus's shade, the corneal caustic. Matte: against the aqueous (1.336) the stroma (about
// 1.40) reflects 0.05 %. No texture reads.
fn stromaRadiance(point: vec3<f32>, normal: vec3<f32>, albedo: vec3<f32>, keyVisibility: f32) -> vec3<f32> {
  let light = splitIrradiance(point, leaveCorneaGrazing(point, normal), IRIS_WRAP);
  return albedo / PI * (light.rest + keyVisibility * light.key) * CORNEA_TRANSMISSION;
}

// Whether the relief casts shadows (io.wesl `pupil.w`, the bench's "Iris relief shadows").
fn reliefShadowsOn() -> bool {
  return eye.pupil.w > 0.5;
}

// The share of the key light (`keyLight`) that reaches `iris` past its own relief. The light, turned
// into the aqueous by the cornea, is followed across the map for as far as a ray rising at its rate
// over the smooth profile needs to clear the relief's top; the visibility is the share of its disc
// above the highest horizon the taps find, over its share above the profile, which the cosine
// already holds. A tap filtered over its stretch catches a crypt that would fall between point
// taps, so three do not band. Three iris reads; none on the roll, nor with the switch off.
fn reliefVisibility(iris: IrisSample) -> f32 {
  if (!reliefShadowsOn() || iris.reliefScale <= 0.0) {
    return 1.0;
  }
  let key = keyLight(iris.point);
  let entry = enterCornea(iris.point, key.dir);
  let across = length(entry.dir.xy);
  if (entry.narrowing <= 0.0 || across < IRIS_SHADOW_OVERHEAD) {
    return 1.0;
  }
  // Rises in mm per mm across toward the light: the ray's, and the smooth profile's under it.
  let toward = entry.dir.xy / across;
  let radial = iris.point.xy / max(iris.radiusMm, ON_AXIS_MM);
  let lightRise = entry.dir.z / across;
  let profileRise = irisFront(iris.radiusMm).slope * dot(radial, toward);
  let here = iris.reliefScale * irisRelief(iris.texel);
  // The parallax's grazing floor, as a rise, bounds the reach too (0.85 mm at most).
  let reachMm = (iris.reliefScale * IRIS_RELIEF_TOP_MM - here) / max(lightRise - profileRise, IRIS_PARALLAX_MIN_DEPTH_RATE);
  if (lightRise <= profileRise || reachMm <= 0.0) {
    return 1.0;
  }
  // A mm toward the light in the map: round by the angle, along by the rest radius's rate.
  let rest = irisRestRadius(iris.radiusMm);
  let uvPerMm = vec2<f32>(-(iris.point.x * toward.y - iris.point.y * toward.x) / (iris.radiusMm * iris.radiusMm * TAU),
    rest.bunching * iris.radiusMm / rest.radiusMm * dot(radial, toward) / (eye.pupil.y - PUPIL_RADIUS_REST_MM));
  let tapMm = reachMm / f32(IRIS_SHADOW_TAPS);
  let tapUv = uvPerMm * tapMm;
  // Across the march the footprint is the pixel's: the longer of its two sides.
  let pixel = select(iris.gradients.ddy, iris.gradients.ddx, dot(iris.gradients.ddx, iris.gradients.ddx) > dot(iris.gradients.ddy, iris.gradients.ddy));
  let start = irisTextureUv(iris.point, rest.radiusMm);
  var horizon = 0.0;
  for (var tap = 0; tap < IRIS_SHADOW_TAPS; tap++) {
    let along = f32(tap) + 0.5;
    let texel = textureSampleGrad(irisMap, irisSampler, start + tapUv * along, tapUv, pixel);
    horizon = max(horizon, (iris.reliefScale * irisRelief(texel) - here) / (tapMm * along));
  }
  // Disc and horizons as elevations; the disc's share above a line is close to a smoothstep.
  let radius = min(max(acos(key.cosRadius), SUN_RADIUS_RAD) * entry.narrowing, 0.5 * PI);
  let lightAngle = atan(lightRise);
  let above = smoothstep(-radius, radius, lightAngle - atan(profileRise + horizon));
  return above / smoothstep(-radius, radius, lightAngle - atan(profileRise));
}

// The root's darkening, past the photo's edge, at current radius `radiusMm`.
fn irisRootShade(radiusMm: f32) -> f32 {
  return mix(1.0, IRIS_ROOT_SHADE, smoothstep(IRIS_ROOT_SHADE_START_MM, IRIS_ROOT_SHADE_END_MM, radiusMm));
}

// What a ray past the front's join meets (`origin` on the join's height, inside it): the
// margin's roll if it gets there before the lens, else the dark interior and the lens front's dim
// mirror of the windows. `footprintMm` softens the roll's silhouette over a pixel; the texture
// gradients are the front's, so the roll's read is as sharp as the front's where they meet.
fn rimRadiance(origin: vec3<f32>, dir: vec3<f32>, footprintMm: f32, gradients: UvGradients) -> vec3<f32> {
  let lensAlong = lensFrontHit(origin, dir);
  let lensPoint = origin + dir * lensAlong;
  let lensNormal = lensFrontNormal(lensPoint);
  let mirrored = reflect(dir, lensNormal);
  let lensReflectance = fresnelDielectric(max(dot(-dir, lensNormal), 0.0), LENS_INDEX / AQUEOUS_INDEX);
  let outward = leaveCornea(lensPoint, mirrored);
  let purkinje = select(vec3<f32>(0.0), glossyRadiance(lensPoint, outward, LENS_ROUGHNESS), dot(outward, outward) > 0.5);
  let interior = PUPIL_RADIANCE + (lensReflectance * CORNEA_TRANSMISSION) * purkinje;

  let lensLimit = select(BEYOND_EYE_MM, lensAlong + footprintMm, lensAlong > 0.0);
  // The angle barely moves along the short trace, so the edge is read once, at the ray's start.
  let edge = pupilEdge(origin.xy);
  let roll = rollHit(origin, dir, lensLimit, edge);
  let rollCover = select(0.0, saturate(1.0 - roll.missMm / footprintMm) * saturate((lensLimit - roll.along) / footprintMm - 0.5), roll.along >= 0.0);
  if (rollCover <= 0.0) {
    return interior;
  }
  let rollPoint = origin + dir * roll.along;
  let rollRadiance = stromaRadiance(rollPoint, rollNormal(rollPoint, edge), rollAlbedo(rollPoint, gradients), 1.0);
  return mix(interior, rollRadiance, rollCover);
}

// The roll's albedo at `point` on it, seen from any side: the photo carried round from the join
// by arc length on round the lip to the back's pigment. Past the photo's pupil edge it folds back
// on its innermost band, where one row held would smear into radial streaks. One iris read.
fn rollAlbedo(point: vec3<f32>, gradients: UvGradients) -> vec3<f32> {
  let restMm = rollRestRadius(rollArcMm(point));
  let folded = max(restMm, 2.0 * PUPIL_RADIUS_REST_MM - restMm);
  return textureSampleGrad(irisMap, irisSampler, irisTextureUv(point, folded), gradients.ddx, gradients.ddy).rgb;
}

// The pupil's edge at the angle of `pointXy`, for the trace's roll and the iris mesh alike: the
// ring's reach half a column either side, their mean the reach and their difference its rate.
// Explicit level, so it is safe in any control flow and in the vertex stage. Four reads.
fn pupilEdge(pointXy: vec2<f32>) -> PupilEdge {
  // Columns run against the angle (`irisTextureUv`); in texels here.
  let column = -atan2(pointXy.y, pointXy.x) / TAU * PUPIL_EDGE_COLUMNS;
  let ahead = pupilEdgeReach(column + 0.5);
  let behind = pupilEdgeReach(column - 0.5);
  return PupilEdge(0.5 * (ahead + behind), (behind - ahead) * PUPIL_EDGE_COLUMNS / TAU);
}

// The ring's reach at `column` (texels), a cubic B-spline through its texels, as two bilinear reads:
// linear between them, the 128 sides of the pupil would show as facets close up.
fn pupilEdgeReach(column: f32) -> f32 {
  let start = floor(column - 0.5);
  let across = column - 0.5 - start;
  let weights = vec4<f32>((1.0 - across) * (1.0 - across) * (1.0 - across), 4.0 - 6.0 * across * across + 3.0 * across * across * across,
    1.0 + 3.0 * across + 3.0 * across * across - 3.0 * across * across * across, across * across * across) / 6.0;
  let pair = vec2<f32>(weights.x + weights.y, weights.z + weights.w);
  let taps = (vec2<f32>(start - 0.5, start + 1.5) + vec2<f32>(weights.y, weights.w) / pair) / PUPIL_EDGE_COLUMNS;
  let texel = pair.x * textureSampleLevel(irisMap, irisSampler, vec2<f32>(taps.x, PUPIL_EDGE_ROW), PUPIL_EDGE_LEVEL).rgb
    + pair.y * textureSampleLevel(irisMap, irisSampler, vec2<f32>(taps.y, PUPIL_EDGE_ROW), PUPIL_EDGE_LEVEL).rgb;
  let height = (dot(texel, LUMINANCE_WEIGHTS) - PUPIL_EDGE_LUMINANCE_MEAN) / PUPIL_EDGE_LUMINANCE_SPAN;
  return PUPIL_EDGE_REACH_MM * clamp(height, -1.0, 1.0);
}
