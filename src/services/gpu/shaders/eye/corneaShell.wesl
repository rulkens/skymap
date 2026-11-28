// eye/corneaShell.wesl — the cornea as one clear shell, shared by its cut section
// (cutFaceFragment.wesl) and its inside where a cut opens it (innerWallFragment.wesl), so the two
// read as the same glass and turn into the sclera over the same limbus.

import package::eye::optics::AQUEOUS_INDEX;
import package::eye::optics::CORNEA_INDEX;

// The cornea's tissue-map id (EYE_TISSUES).
const CORNEA: u32 = 1u;
// The globe's centre of polar angle (tissue-map.json `centres_z_mm`) and the arc radius that turns
// it into mm along the wall.
const GLOBE_CENTRE_Z_MM: f32 = -12.96;
const GLOBE_ARC_RADIUS_MM: f32 = 11.5;
// The limbus, arc mm along the globe from the axis: clear cornea at the first, opaque sclera at the
// second. 1.5 mm wide [S: the limbal transition zone, 1 to 2 mm], centred on the map's slanted
// cornea|sclera border (7.0 mm at the outer face, 8.1 mm at the inner [V: tissue-map.png]).
const LIMBUS_MM = vec2<f32>(6.8, 8.3);
// The shell for its path length: concentric spheres round a centre between its front's and back's
// centres of curvature [M].
const CORNEA_CENTRE = vec3<f32>(0.0, 0.0, -7.2);
// A clear cornea loses a few percent over its 0.55 mm [M], scattered a cool grey.
const CORNEA_SCATTER_PER_MM: f32 = 0.06;
// Where a ray in the shell leaves it, and along what; `intoAir` out of the front, else out of the
// back into the aqueous; `leaves` false when that face turns it back.
struct CorneaExit {
  point: vec3<f32>,
  dir: vec3<f32>,
  intoAir: bool,
  leaves: bool,
};

// 0 on the clear cornea, 1 on the sclera, by the point's arc from the axis.
fn limbusGrade(pointMm: vec3<f32>) -> f32 {
  let arcMm = atan2(length(pointMm.xy), pointMm.z - GLOBE_CENTRE_Z_MM) * GLOBE_ARC_RADIUS_MM;
  return smoothstep(LIMBUS_MM.x, LIMBUS_MM.y, arcMm);
}

// Path length (mm) from a point of the shell along `dir` to where it leaves the shell, `depth`
// through it (0 outer face) of `thicknessMm`.
fn corneaPathMm(point: vec3<f32>, dir: vec3<f32>, depth: f32, thicknessMm: f32) -> f32 {
  let fromCentre = point - CORNEA_CENTRE;
  let radius = length(fromCentre);
  let along = dot(fromCentre, dir);
  let outer = radius + depth * thicknessMm;
  let inner = max(radius - (1.0 - depth) * thicknessMm, 0.0);
  let outExit = sqrt(max(along * along - radius * radius + outer * outer, 0.0)) - along;
  let innerDisc = along * along - radius * radius + inner * inner;
  let innerHit = -along - sqrt(max(innerDisc, 0.0));
  return select(outExit, min(outExit, innerHit), innerDisc >= 0.0 && innerHit > 0.0);
}

// The ray from a point of the shell (`depth` through it) along `dir` out of it, refracted into air
// or aqueous. A ray in from the cut plane meets the curved faces obliquely: past 46.6 degrees at the
// front, 76 at the back, they turn it back, light-guided round the shell; that path is not followed.
fn corneaExit(point: vec3<f32>, dir: vec3<f32>, depth: f32, thicknessMm: f32) -> CorneaExit {
  let exitPoint = point + dir * corneaPathMm(point, dir, depth, thicknessMm);
  let fromCentre = exitPoint - CORNEA_CENTRE;
  let intoAir = length(fromCentre) > length(point - CORNEA_CENTRE);
  let outward = normalize(fromCentre) * select(-1.0, 1.0, intoAir);
  let out = refract(dir, -outward, select(CORNEA_INDEX / AQUEOUS_INDEX, CORNEA_INDEX, intoAir));
  return CorneaExit(exitPoint, out, intoAir, dot(out, out) > 0.5);
}
