// eye/optics.wesl — a view ray's path from air through cornea and aqueous onto the iris, the
// pupil margin and the lens, from outside. Surfaces are subject de98's measured fits
// (packages/eye-bench/scripts/blender/fit_de98.json): the cornea front is the drawn mesh, its back
// the conic below, the iris front a radial profile read off the mesh, the pupil margin and the lens
// front fitted to the mesh at load (io.wesl). The pupil dilates by a remap of the iris's rest
// radii the CPU tabulates per frame (`irisRemapTables`), so here it is two table lookups; one
// surface carries it: the profile bends onto the margin's roll, a torus whose waist is the pupil.
// Millimetres, eye frame; a hit distance of -1 is a miss.

import package::eye::io::eye;
import package::lib::math::PI;
import package::lib::math::TAU;

const CORNEA_INDEX: f32 = 1.376;
const AQUEOUS_INDEX: f32 = 1.336;
// Reflection happens at the air-tear surface; the tear film is too thin to bend the ray.
const TEAR_INDEX: f32 = 1.337;

// Conic x^2 + y^2 + (1 + Q) w^2 - 2 R w = 0, w the depth below its apex.
const CORNEA_BACK_APEX_Z: f32 = -0.552;
const CORNEA_BACK_RADIUS: f32 = 6.1296;
const CORNEA_BACK_CONIC: f32 = -0.5603;
// The model joins the back surface to the sclera past here; a ray beyond it is in limbal tissue.
const CORNEA_BACK_EDGE_MM: f32 = 6.3;

// The pupil the model and the iris photo were taken at; mirrored in
// src/layers/eye/globe/data/pupilRadiusRestMm.constant.ts (parity test).
const PUPIL_RADIUS_REST_MM: f32 = 2.01;
// Entries per remap table (io.wesl); mirrored in irisProfile.constants.ts (parity test).
const IRIS_PROFILE_BINS: i32 = 16;
const IRIS_MEAN_Z: f32 = -4.05;
const IRIS_FIT_STEPS: i32 = 3;
// The front meets the roll this far round the tube from its outward side (110 deg), where the
// arc's slope is about the profile's (0.36), and bends onto the profile over this many tube radii.
const ROLL_JOIN_COS: f32 = -0.342;
const ROLL_JOIN_SIN: f32 = 0.940;
const ROLL_BLEND_TUBES: f32 = 0.6;
// The roll is traced as a distance field from the wall's quadric, which lies just inside its open
// side; a ray that comes within this of the tube has met it.
const ROLL_TRACE_STEPS: i32 = 6;
const ROLL_HIT_MM: f32 = 2e-4;
// The pupil's edge reaches in past the torus by up to this much where the photo is bright and
// stands back where it is dark (iris.wesl `pupilEdge`): the margin's crenations [M: 0.05-0.15 mm].
// Under the join's span (0.66 tube radii, 0.11 mm), so the edge map below stays one-to-one.
const PUPIL_EDGE_REACH_MM: f32 = 0.06;
// Rest mm past the join over which the iris mesh's roll shift gives way to the remap (`irisMove`).
// The two disagree by up to 0.09 mm at the join, and narrower than this folds the mesh at the
// widest pupil (4 mm, whose remap squeezes the tissue there to half).
const REMAP_EASE_MM: f32 = 0.6;
// Newton steps of `irisMoveRestRadius` across that ease.
const IRIS_MOVE_STEPS: i32 = 3;
// The lens's anterior cortex (Gullstrand); against the aqueous it reflects about 0.03 %.
const LENS_INDEX: f32 = 1.386;
// The blur (rad) of what clear eye tissue mirrors: the lens's surface and section, its in-situ
// reflection through the pupil (Purkinje III, iris.wesl) and the cornea's cut glass.
const LENS_ROUGHNESS: f32 = 0.01;
// Light leaving the aqueous crosses both cornea surfaces; one sphere through the apex, aqueous
// to air, of the pair's power stands in: 0.376 / 7.21 - 0.040 / 6.13 mm = 45.7 D, so
// 0.336 / 45.7 D = 7.35 mm. Paths off the view ray (the lens's reflection) use it.
const CORNEA_EQUIVALENT_RADIUS_MM: f32 = 7.35;
// Fixed-point steps of `enterCornea`, each refracting at the exit its previous guess finds.
const CORNEA_ENTRY_STEPS: i32 = 2;
// A refracted ray that sinks slower than this (-dir.z) skims the iris into the angle's tissue.
const MIN_AQUEOUS_DEPTH_RATE: f32 = 0.05;
const STRAIGHT_BACK = vec3<f32>(0.0, 0.0, -1.0);
// Farther than any surface of the eye: the distance of a miss, and a trace with no limit.
const BEYOND_EYE_MM: f32 = 1e3;
// Closer to the optical axis than this, a point has no radial direction.
const ON_AXIS_MM: f32 = 1e-4;

// The view ray inside the aqueous: from the back surface (`origin`) along `dir`. When it does not
// cross (`crosses` false), `dir` is straight back and the ray ends in the angle's tissue.
struct AqueousRay {
  origin: vec3<f32>,
  dir: vec3<f32>,
  crosses: bool,
};

// The iris front at one radius: its height and dz/dr.
struct IrisHeight {
  zMm: f32,
  slope: f32,
};

// Where tissue now at a radius sat at rest, and d(rest r²)/d(r²): how much it has bunched up.
struct IrisRest {
  radiusMm: f32,
  bunching: f32,
};

// One remap-table segment (io.wesl `irisSegments`) and how far along it a table position falls.
struct IrisSegment {
  ends: vec4<f32>,
  fraction: f32,
};

// Where the iris mesh moves tissue from a rest radius, before the pupil's edge: its radius and
// height change, each with its rate per rest mm.
struct IrisMove {
  radiusMm: f32,
  radiusRate: f32,
  liftMm: f32,
  liftRate: f32,
};

// A trace onto the roll: the distance along the ray, and how near it came (0 on a hit).
struct RollHit {
  along: f32,
  missMm: f32,
};

// The pupil's edge at one angle: how far in it reaches at the waist (mm) and that reach's rate
// round the pupil (mm per radian of atan2(y, x)).
struct PupilEdge {
  reachMm: f32,
  reachPerTurn: f32,
};

// How the edge moves a roll point at undeformed radius r: inward by `inwardMm`, and the moved
// radius's rates, d/dr and d/d(angle). The reach is whole at the waist and nothing at the join
// (front and back alike), linear between.
struct PupilEdgeShift {
  inwardMm: f32,
  radiusRate: f32,
  turnRate: f32,
};

// Light from outside reaching a point in the aqueous: the unit direction back toward its source, and
// how much the cornea narrows angles about it (rad inside per rad outside, by Snell's law's
// derivative). `narrowing` 0: the source lies behind the cornea's surface there.
struct CorneaEntry {
  dir: vec3<f32>,
  narrowing: f32,
};

// Unpolarised Fresnel reflectance of a dielectric, `relativeIndex` = n(far side) / n(near side).
fn fresnelDielectric(cosIncident: f32, relativeIndex: f32) -> f32 {
  let sinSqTransmitted = (1.0 - cosIncident * cosIncident) / (relativeIndex * relativeIndex);
  if (sinSqTransmitted >= 1.0) {
    return 1.0;
  }
  let cosTransmitted = sqrt(1.0 - sinSqTransmitted);
  let perpendicular = (cosIncident - relativeIndex * cosTransmitted) / (cosIncident + relativeIndex * cosTransmitted);
  let parallel = (relativeIndex * cosIncident - cosTransmitted) / (relativeIndex * cosIncident + cosTransmitted);
  return 0.5 * (perpendicular * perpendicular + parallel * parallel);
}

// Distance from `origin` (in front of the back surface) along `dir` to it.
fn corneaBackHit(origin: vec3<f32>, dir: vec3<f32>) -> f32 {
  let flatness = 1.0 + CORNEA_BACK_CONIC;
  let depth = CORNEA_BACK_APEX_Z - origin.z;
  let depthRate = -dir.z;
  let quadA = dot(dir.xy, dir.xy) + flatness * depthRate * depthRate;
  let halfB = dot(origin.xy, dir.xy) + (flatness * depth - CORNEA_BACK_RADIUS) * depthRate;
  let quadC = dot(origin.xy, origin.xy) + flatness * depth * depth - 2.0 * CORNEA_BACK_RADIUS * depth;
  let discriminant = halfB * halfB - quadA * quadC;
  // quadC > 0 in front of the surface, so a ray heading away (halfB >= 0) has no forward root.
  if (discriminant < 0.0 || halfB >= 0.0) {
    return -1.0;
  }
  // The near root as c / q: no cancellation however close the surfaces are.
  return quadC / (sqrt(discriminant) - halfB);
}

// Outward (anterior) unit normal of the back conic at a point on it: the gradient of its equation.
fn corneaBackNormal(point: vec3<f32>) -> vec3<f32> {
  let depth = CORNEA_BACK_APEX_Z - point.z;
  return normalize(vec3<f32>(point.xy, CORNEA_BACK_RADIUS - (1.0 + CORNEA_BACK_CONIC) * depth));
}

// The view ray along `view` refracted through the cornea front at `point` (the mesh, with its
// `normal`) and the back conic. A miss past the back edge, total internal reflection (refract
// gives 0) or a ray skimming the iris does not cross.
fn intoAqueous(point: vec3<f32>, view: vec3<f32>, normal: vec3<f32>) -> AqueousRay {
  let inCornea = refract(view, normal, 1.0 / CORNEA_INDEX);
  let backAlong = corneaBackHit(point, inCornea);
  let backPoint = point + inCornea * max(backAlong, 0.0);
  let inAqueous = refract(inCornea, corneaBackNormal(backPoint), CORNEA_INDEX / AQUEOUS_INDEX);
  let crosses = backAlong > 0.0 && length(backPoint.xy) < CORNEA_BACK_EDGE_MM && inAqueous.z < -MIN_AQUEOUS_DEPTH_RATE;
  return AqueousRay(backPoint, select(STRAIGHT_BACK, inAqueous, crosses), crosses);
}

// Where `radiusMm` (current) falls in the remap tables, which run from the pupil to the root:
// a fractional entry, clamped to the tables.
fn irisTableAt(radiusMm: f32) -> f32 {
  return clamp((radiusMm - eye.pupil.x) * eye.pupil.z, 0.0, f32(IRIS_PROFILE_BINS - 1));
}

fn irisSegmentAt(along: f32) -> IrisSegment {
  let lower = min(i32(along), IRIS_PROFILE_BINS - 2);
  return IrisSegment(eye.irisSegments[lower], along - f32(lower));
}

// The remapped profile at a table position, linear between entries, so the slope is the
// segment's own and costs no second lookup.
fn irisProfileAt(along: f32) -> IrisHeight {
  let segment = irisSegmentAt(along);
  return IrisHeight(mix(segment.ends.x, segment.ends.y, segment.fraction), (segment.ends.y - segment.ends.x) * eye.pupil.z);
}

// Where iris tissue now at `radiusMm` sat at rest (`irisRestRadius` in TS, tabulated).
fn irisRestRadius(radiusMm: f32) -> IrisRest {
  let segment = irisSegmentAt(irisTableAt(radiusMm));
  let rest = mix(segment.ends.z, segment.ends.w, segment.fraction);
  return IrisRest(rest, rest * (segment.ends.w - segment.ends.z) * eye.pupil.z / max(radiusMm, eye.pupil.x));
}

// The roll's tube follows the pupil: its waist, the innermost circle, is the pupil's radius.
fn rollCentreRadius() -> f32 {
  return eye.pupil.x + eye.irisMargin.y;
}

fn rollJoinRadius() -> f32 {
  return eye.pupil.x + eye.irisMargin.y * (1.0 + ROLL_JOIN_COS);
}

fn rollJoinZ() -> f32 {
  return eye.irisMargin.x + eye.irisMargin.y * ROLL_JOIN_SIN;
}

// Where tissue that sat at `restMm` lies in the remap tables now: `irisRestRadius` inverted, exactly,
// as both columns are linear between entries. A binary search of the rest column (4 reads); past
// the root it carries on along the last segment.
fn irisTableAtRest(restMm: f32) -> f32 {
  var lower = 0;
  var upper = IRIS_PROFILE_BINS - 2;
  while (lower < upper) {
    let middle = (lower + upper) / 2;
    if (eye.irisSegments[middle].w < restMm) {
      lower = middle + 1;
    } else {
      upper = middle;
    }
  }
  let ends = eye.irisSegments[lower];
  return f32(lower) + (restMm - ends.z) / (ends.w - ends.z);
}

// The iris mesh's move of tissue at `restMm` (vertexIris.wesl). Inward of the join the margin's roll
// shifts whole, as the traced torus does; outward, the radius eases onto the remap's, and the height
// takes the traced front's change there, so the iris keeps its thickness and the rim stays closed.
fn irisMove(restMm: f32) -> IrisMove {
  let shiftMm = eye.pupil.x - PUPIL_RADIUS_REST_MM;
  let restJoinMm = rollJoinRadius() - shiftMm;
  // The remap's radius and the rest front's profile, held at the join inward of it.
  let along = irisTableAtRest(max(restMm, restJoinMm));
  let segment = irisSegmentAt(along);
  let ends = segment.ends;
  let remappedMm = eye.pupil.x + along / eye.pupil.z;
  let remappedRate = 1.0 / ((ends.w - ends.z) * eye.pupil.z);
  let restProfile = IrisHeight(mix(ends.x, ends.y, segment.fraction), (ends.y - ends.x) / (ends.w - ends.z));

  let ease = saturate((restMm - restJoinMm) / REMAP_EASE_MM);
  let blend = ease * ease * (3.0 - 2.0 * ease);
  let blendRate = 6.0 * ease * (1.0 - ease) / REMAP_EASE_MM;
  let shiftedMm = restMm + shiftMm;
  let radiusMm = mix(shiftedMm, remappedMm, blend);
  let radiusRate = mix(1.0, remappedRate, blend) + (remappedMm - shiftedMm) * blendRate;

  // The traced front here less the rest front there: zero on the roll and wherever the radius is
  // the remap's, since both then read the same table entry.
  let front = irisFront(radiusMm);
  let restFront = irisFrontFromPupil(restMm - PUPIL_RADIUS_REST_MM, restProfile);
  return IrisMove(radiusMm, radiusRate, front.zMm - restFront.zMm, front.slope * radiusRate - restFront.slope);
}

// The rest radius of the tissue `irisMove` puts at `radiusMm`: exact on the roll's shift and on the
// remap (`irisRestRadius`), Newton steps across the ease between, where the move is monotone.
fn irisMoveRestRadius(radiusMm: f32) -> f32 {
  let shiftMm = eye.pupil.x - PUPIL_RADIUS_REST_MM;
  let restJoinMm = rollJoinRadius() - shiftMm;
  let shiftedMm = radiusMm - shiftMm;
  let remappedMm = irisRestRadius(radiusMm).radiusMm;
  if (shiftedMm <= restJoinMm) {
    return shiftedMm;
  }
  if (remappedMm >= restJoinMm + REMAP_EASE_MM) {
    return remappedMm;
  }
  var restMm = clamp(0.5 * (shiftedMm + remappedMm), restJoinMm, restJoinMm + REMAP_EASE_MM);
  for (var step = 0; step < IRIS_MOVE_STEPS; step++) {
    let carried = irisMove(restMm);
    restMm = clamp(restMm - (carried.radiusMm - radiusMm) / carried.radiusRate, restJoinMm, restJoinMm + REMAP_EASE_MM);
  }
  return restMm;
}

// Where the iris tissue the mesh moved to `point` sat at rest, before the pupil's edge; past the
// root, where nothing moves, the point itself. The cut face reads the rest iris there. At the rest
// pupil the move is the identity, which the tables' round trip misses by ~1e-6 mm: skipped.
fn irisRestPoint(point: vec3<f32>) -> vec3<f32> {
  let radiusMm = length(point.xy);
  if (eye.pupil.x == PUPIL_RADIUS_REST_MM || radiusMm >= eye.pupil.y || radiusMm < ON_AXIS_MM) {
    return point;
  }
  let restMm = irisMoveRestRadius(radiusMm);
  return vec3<f32>(point.xy * (restMm / radiusMm), point.z - irisMove(restMm).liftMm);
}

// The iris front at current radius `radiusMm`. From the join outward it bends from the roll's arc
// onto the remapped profile (C1: at the join it is the arc, in height and slope); inward of the
// join it is flat at the join's height, which a ray reaches only on its way into the pupil
// (`irisHit`), and the roll takes over there.
fn irisFront(radiusMm: f32) -> IrisHeight {
  return irisFrontFromPupil(radiusMm - eye.pupil.x, irisProfileAt(irisTableAt(max(radiusMm, rollJoinRadius()))));
}

// `irisFront` `fromPupilMm` outward of any pupil's waist, given `profile` there (or at the join,
// inward of it): the roll's arc moves with the pupil, so only the profile depends on which. The
// iris mesh reads the front at the rest pupil through it (vertexIris.wesl).
fn irisFrontFromPupil(fromPupilMm: f32, profile: IrisHeight) -> IrisHeight {
  let tube = eye.irisMargin.y;
  let join = tube * (1.0 + ROLL_JOIN_COS);
  let blendSpan = ROLL_BLEND_TUBES * tube;
  let fromWaist = max(fromPupilMm, join);
  let fromCentre = min(fromWaist, join + blendSpan) - tube;
  let arcRise = sqrt(tube * tube - fromCentre * fromCentre);
  let arc = IrisHeight(eye.irisMargin.x + arcRise, -fromCentre / arcRise);
  let along = saturate((fromWaist - join) / blendSpan);
  let blend = along * along * (3.0 - 2.0 * along);
  let blendRate = 6.0 * along * (1.0 - along) / blendSpan;
  let slope = mix(arc.slope, profile.slope, blend) + (profile.zMm - arc.zMm) * blendRate;
  return IrisHeight(mix(arc.zMm, profile.zMm, blend), select(slope, 0.0, fromPupilMm < join));
}

// Where a ray in the aqueous (dir.z < 0) meets the iris front: the mean plane, then fixed-point
// steps onto the profile table, the last onto the front itself, whose roll blend differs from the
// table by at most 0.02 mm and only within ROLL_BLEND_TUBES of the join. The relief is added by
// the caller, along the same ray.
fn irisHit(origin: vec3<f32>, dir: vec3<f32>) -> vec3<f32> {
  let join = rollJoinRadius();
  var along = (IRIS_MEAN_Z - origin.z) / dir.z;
  for (var iteration = 1; iteration < IRIS_FIT_STEPS; iteration++) {
    let point = origin + dir * along;
    along = (irisProfileAt(irisTableAt(max(length(point.xy), join))).zMm - origin.z) / dir.z;
  }
  let point = origin + dir * along;
  along = (irisFront(length(point.xy)).zMm - origin.z) / dir.z;
  return origin + dir * along;
}

// The roll's inner wall as the hyperboloid that matches it to second order at its waist:
// r² = w² + (w / tube)·(z - zc)², w the pupil's radius less the edge's farthest reach. Inside the
// tube's open side everywhere, so it starts `rollHit`'s trace outside the tissue and close to it.
// Distance along `dir` from `origin` (in the pupil's open space, above the margin) to where the ray
// enters it.
fn pupilWallHit(origin: vec3<f32>, dir: vec3<f32>) -> f32 {
  let waist = eye.pupil.x - PUPIL_EDGE_REACH_MM;
  let flare = waist / eye.irisMargin.y;
  let height = origin.z - eye.irisMargin.x;
  let quadA = dot(dir.xy, dir.xy) - flare * dir.z * dir.z;
  let halfB = dot(origin.xy, dir.xy) - flare * height * dir.z;
  let quadC = dot(origin.xy, origin.xy) - flare * height * height - waist * waist;
  let discriminant = halfB * halfB - quadA * quadC;
  if (discriminant < 0.0) {
    return -1.0;
  }
  // The root where the ray crosses into the tissue is the one with quadA·t + halfB = +sqrt(D);
  // as C / q it stays exact when quadA is near 0 (a ray parallel to the asymptotes).
  // An origin already past it (the near rim's roll) is its own start.
  let entry = select(quadC / (-halfB - sqrt(discriminant)), 0.0, quadC >= 0.0);
  return select(-1.0, entry, entry >= 0.0);
}

fn pupilEdgeShift(radiusMm: f32, edge: PupilEdge) -> PupilEdgeShift {
  let span = rollJoinRadius() - eye.pupil.x;
  let share = saturate((rollJoinRadius() - radiusMm) / span);
  let inBand = share > 0.0 && share < 1.0;
  return PupilEdgeShift(edge.reachMm * share, select(1.0, 1.0 + edge.reachMm / span, inBand), -edge.reachPerTurn * share);
}

// The undeformed radius of a point the edge moved to `radiusMm`: `pupilEdgeShift` inverted, exactly,
// as the share is linear in the radius.
fn rollUnreachedRadius(radiusMm: f32, edge: PupilEdge) -> f32 {
  let span = rollJoinRadius() - eye.pupil.x;
  return radiusMm + edge.reachMm * saturate((rollJoinRadius() - radiusMm) / (span + edge.reachMm));
}

// Distance from `point` to the edged roll, negative inside the tissue: the tube's distance at the
// undeformed point, which the edge's map stretches by up to `rollStepScale`'s inverse.
fn rollDistance(point: vec3<f32>, edge: PupilEdge) -> f32 {
  let section = vec2<f32>(rollUnreachedRadius(length(point.xy), edge) - rollCentreRadius(), point.z - eye.irisMargin.x);
  return length(section) - eye.irisMargin.y;
}

// Where a ray from the pupil's open space meets the roll, its edge reaching in by `edge`; past
// `limitAlong` (the lens) it is not followed. Steps shrink by the edge map's steepest stretch,
// radial and round the pupil, so none oversteps into the tissue.
fn rollHit(origin: vec3<f32>, dir: vec3<f32>, limitAlong: f32, edge: PupilEdge) -> RollHit {
  var along = pupilWallHit(origin, dir);
  if (along < 0.0 || along > limitAlong) {
    return RollHit(-1.0, BEYOND_EYE_MM);
  }
  let span = rollJoinRadius() - eye.pupil.x;
  let stepScale = 1.0 / max(1.0, length(vec2<f32>(span / (span + edge.reachMm), edge.reachPerTurn / eye.pupil.x)));
  var closest = BEYOND_EYE_MM;
  for (var step = 0; step < ROLL_TRACE_STEPS; step++) {
    let distance = rollDistance(origin + dir * along, edge);
    if (distance < ROLL_HIT_MM) {
      return RollHit(along, 0.0);
    }
    closest = min(closest, distance);
    along += distance * stepScale;
  }
  return RollHit(along, closest);
}

// How far round the tube `point` on the roll lies from the join, in mm of arc, growing past the
// waist and on round the back, so it suits a point seen from either side. The quarter under the
// front counts back from the join; the outer back quarter carries on past the back's.
fn rollArcMm(point: vec3<f32>) -> f32 {
  let section = vec2<f32>(length(point.xy) - rollCentreRadius(), point.z - eye.irisMargin.x);
  let join = vec2<f32>(ROLL_JOIN_COS, ROLL_JOIN_SIN);
  let turn = atan2(join.x * section.y - join.y * section.x, dot(join, section));
  return eye.irisMargin.y * select(turn, turn + TAU, turn < -0.5 * PI);
}

// Where tissue `arcMm` round the roll from the join sat at rest, as the front would carry on: the
// remap extended at its rate at the join, where the front leaves along the tube, ROLL_JOIN_SIN mm
// inward per mm of arc. So the photo runs on round the margin with no kink.
fn rollRestRadius(arcMm: f32) -> f32 {
  let segment = irisSegmentAt(irisTableAt(rollJoinRadius()));
  let restPerArc = ROLL_JOIN_SIN * (segment.ends.w - segment.ends.z) * eye.pupil.z;
  return mix(segment.ends.z, segment.ends.w, segment.fraction) - arcMm * restPerArc;
}

// The edged roll's unit normal at a point on it, out of the tissue: the tube's normal at the
// undeformed point carried through the edge's map by its inverse-transpose (radial, round, z).
fn rollNormal(point: vec3<f32>, edge: PupilEdge) -> vec3<f32> {
  let radius = max(length(point.xy), ON_AXIS_MM);
  let unreached = rollUnreachedRadius(radius, edge);
  let shift = pupilEdgeShift(unreached, edge);
  let section = vec2<f32>(unreached - rollCentreRadius(), point.z - eye.irisMargin.x);
  let outward = point.xy / radius;
  let around = vec2<f32>(-outward.y, outward.x);
  return normalize(vec3<f32>((outward - around * (shift.turnRate / radius)) * section.x, shift.radiusRate * section.y));
}

// Distance along `dir` from `origin` (in front of it) to the lens front sphere.
fn lensFrontHit(origin: vec3<f32>, dir: vec3<f32>) -> f32 {
  let fromCentre = origin - vec3<f32>(0.0, 0.0, eye.lensFront.x);
  let halfB = dot(fromCentre, dir);
  let discriminant = halfB * halfB - (dot(fromCentre, fromCentre) - eye.lensFront.y * eye.lensFront.y);
  return select(-1.0, -halfB - sqrt(max(discriminant, 0.0)), discriminant >= 0.0 && halfB < 0.0);
}

fn lensFrontNormal(point: vec3<f32>) -> vec3<f32> {
  return normalize(point - vec3<f32>(0.0, 0.0, eye.lensFront.x));
}

// The equivalent cornea's outward unit normal where a ray from inside the aqueous (`origin`, unit
// `dir`) leaves it.
fn equivalentCorneaExit(origin: vec3<f32>, dir: vec3<f32>) -> vec3<f32> {
  let fromCentre = origin + vec3<f32>(0.0, 0.0, CORNEA_EQUIVALENT_RADIUS_MM);
  let halfB = dot(fromCentre, dir);
  let along = -halfB + sqrt(max(halfB * halfB - dot(fromCentre, fromCentre)
    + CORNEA_EQUIVALENT_RADIUS_MM * CORNEA_EQUIVALENT_RADIUS_MM, 0.0));
  return (fromCentre + dir * along) / CORNEA_EQUIVALENT_RADIUS_MM;
}

// A ray from inside the aqueous (`origin`, unit `dir`) refracted out through the equivalent
// cornea into the air (0 on total internal reflection).
fn leaveCornea(origin: vec3<f32>, dir: vec3<f32>) -> vec3<f32> {
  return refract(dir, -equivalentCorneaExit(origin, dir), AQUEOUS_INDEX);
}

// `leaveCornea`, except that past the critical angle the ray leaves along the surface rather than
// turning back, so the direction never jumps: refract's root held at zero.
fn leaveCorneaGrazing(origin: vec3<f32>, dir: vec3<f32>) -> vec3<f32> {
  let outward = equivalentCorneaExit(origin, dir);
  let cosine = dot(dir, outward);
  let root = sqrt(max(1.0 - AQUEOUS_INDEX * AQUEOUS_INDEX * (1.0 - cosine * cosine), 0.0));
  return normalize(AQUEOUS_INDEX * dir + (root - AQUEOUS_INDEX * cosine) * outward);
}

// `leaveCornea` inverted: the light along unit `outside` (toward its source) as it reaches `origin`
// through the equivalent cornea.
fn enterCornea(origin: vec3<f32>, outside: vec3<f32>) -> CorneaEntry {
  var dir = outside;
  var surface = vec3<f32>(0.0, 0.0, 1.0);
  for (var step = 0; step < CORNEA_ENTRY_STEPS; step++) {
    surface = equivalentCorneaExit(origin, dir);
    dir = -refract(-outside, surface, 1.0 / AQUEOUS_INDEX);
  }
  let outsideCos = dot(outside, surface);
  if (outsideCos <= 0.0) {
    return CorneaEntry(dir, 0.0);
  }
  return CorneaEntry(dir, outsideCos / (AQUEOUS_INDEX * max(dot(dir, surface), outsideCos)));
}
