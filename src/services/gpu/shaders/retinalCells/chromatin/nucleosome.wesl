// retinalCells/chromatin/nucleosome.wesl — a near nucleosome as one mesh made from the vertex index:
// its incoming linker DNA, its wrap (the 147 bp on the histone core), the core, a squat disc (PDB
// 1KX5, Davey 2002), and a round cap on each wrap end. The DNA is one tube along one curve: the
// generator's Hermite linker (scripts/chromatin/growChain.py) from the previous nucleosome's exit to
// this one's entry, then the superhelix of scripts/chromatin/fitSuperhelix.py (radius 4.22 nm, 1.81
// turns clockwise from −0.579 rad, 2.39 nm a turn, flattening to ±1.65 nm), bending over its last
// 8 % at each end onto the generator's DNA ends (frame.entryNm…). A joint ring is made by one function
// from the same item words in both nucleosomes' instances, so neighbours meet exactly. Topology
// mirrors nucleosomeMesh.constants.ts.

import package::retinalCells::chromatin::io::frame;
import package::retinalCells::chromatin::item::rotateByQuat;

const LINKER_RINGS: u32 = 8u;
const WRAP_RINGS: u32 = 37u;
const TUBE_SIDES: u32 = 8u;
const CORE_RINGS: u32 = 8u;
const CORE_SIDES: u32 = 12u;
// A cap's ring at 45° and its pole. Squat, so where the next nucleosome's linker does go on, the cap
// stays inside that tube: the linker bends off the cap's axis by under ~0.05 nm within its height.
const CAP_HEIGHT_NM: f32 = 0.5;
const CAP_COS: f32 = 0.7071068;
const HELIX_RADIUS_NM: f32 = 4.22;
const HELIX_START_RAD: f32 = -0.579;
const HELIX_TURNS: f32 = 1.814;
const HELIX_PITCH_NM: f32 = 2.39;
const HELIX_END_Z_NM: f32 = 1.65;
// The share of the wrap at each end that bends from the superhelix onto the DNA end.
const WRAP_END_SHARE: f32 = 0.08;
const DNA_RADIUS_NM: f32 = 1.0;
const TAU: f32 = 6.283185307;
// The farthest the wrap reaches from the centre: its ends plus the DNA's radius.
const NUCLEOSOME_REACH_NM: f32 = 6.7;
// The painted groove's half width on the unit sphere: 0.4 nm of the ellipsoid's 3.3 nm half height.
const PAINTED_GROOVE: f32 = 0.12;
// The histone octamer: a rounded disc inside the wrap, its profile (radius, height) from the top.
const CORE_PROFILE = array<vec2<f32>, 8>(
  vec2<f32>(0.0, 2.8), vec2<f32>(2.4, 2.8), vec2<f32>(3.1, 2.5), vec2<f32>(3.4, 1.8),
  vec2<f32>(3.4, -1.8), vec2<f32>(3.1, -2.5), vec2<f32>(2.4, -2.8), vec2<f32>(0.0, -2.8),
);
// The core's profile normals, (radial, height).
const CORE_NORMALS = array<vec2<f32>, 8>(
  vec2<f32>(0.0, 1.0), vec2<f32>(0.3, 0.95), vec2<f32>(0.8, 0.6), vec2<f32>(1.0, 0.1),
  vec2<f32>(1.0, -0.1), vec2<f32>(0.8, -0.6), vec2<f32>(0.3, -0.95), vec2<f32>(0.0, -1.0),
);

struct NucleosomeVertex {
  position: vec3<f32>,
  normal: vec3<f32>,
  // 1 on the DNA, 0 on the protein.
  dna: f32,
};

// A point on the DNA's centreline and its running direction (any length).
struct CurvePoint {
  position: vec3<f32>,
  direction: vec3<f32>,
};

// On the nucleosome's ellipsoid (a unit-sphere point), the wrap is the band outside the core's
// footprint: the core is 3.4 of the particle's 6 nm half width, so DNA from 0.55 out, softened;
// the groove between its two turns (at mid height, the turns 2.39 nm apart) shows the core.
fn paintedDna(unitPoint: vec3<f32>) -> f32 {
  let groove = 1.0 - 0.7 * exp(-unitPoint.z * unitPoint.z / (PAINTED_GROOVE * PAINTED_GROOVE));
  return smoothstep(0.5, 0.6, length(unitPoint.xy)) * groove;
}

// The cubic Hermite from `head` (running along `headRun`) to `tail` (along `tailRun`), both runs
// unit and scaled by `reach`, at `along` in [0, 1]: growChain.py's `hermite`.
fn hermitePoint(head: vec3<f32>, headRun: vec3<f32>, tail: vec3<f32>, tailRun: vec3<f32>, reach: f32, along: f32) -> CurvePoint {
  let square = along * along;
  let cube = square * along;
  let position = (2.0 * cube - 3.0 * square + 1.0) * head + (cube - 2.0 * square + along) * reach * headRun +
    (3.0 * square - 2.0 * cube) * tail + (cube - square) * reach * tailRun;
  let direction = (6.0 * square - 6.0 * along) * head + (3.0 * square - 4.0 * along + 1.0) * reach * headRun +
    (6.0 * along - 6.0 * square) * tail + (3.0 * square - 2.0 * along) * reach * tailRun;
  return CurvePoint(position, direction);
}

fn helixPoint(share: f32) -> CurvePoint {
  let angle = HELIX_START_RAD - TAU * HELIX_TURNS * share;
  let rise = HELIX_PITCH_NM * HELIX_TURNS * (share - 0.5);
  let climb = select(0.0, HELIX_PITCH_NM * HELIX_TURNS, abs(rise) < HELIX_END_Z_NM);
  let spin = -TAU * HELIX_TURNS * HELIX_RADIUS_NM;
  return CurvePoint(
    vec3<f32>(HELIX_RADIUS_NM * cos(angle), HELIX_RADIUS_NM * sin(angle), clamp(rise, -HELIX_END_Z_NM, HELIX_END_Z_NM)),
    vec3<f32>(-spin * sin(angle), spin * cos(angle), climb),
  );
}

// The wrap's centreline in the nucleosome's frame: share 0 where the DNA enters, 1 where it leaves.
fn wrapPoint(share: f32) -> CurvePoint {
  if (share < WRAP_END_SHARE) {
    let onHelix = helixPoint(WRAP_END_SHARE);
    let entry = frame.entryNm.xyz;
    return hermitePoint(entry, frame.entryDirection.xyz, onHelix.position, normalize(onHelix.direction),
      distance(entry, onHelix.position), share / WRAP_END_SHARE);
  }
  if (share > 1.0 - WRAP_END_SHARE) {
    let onHelix = helixPoint(1.0 - WRAP_END_SHARE);
    let exit = frame.exitNm.xyz;
    return hermitePoint(onHelix.position, normalize(onHelix.direction), exit, frame.exitDirection.xyz,
      distance(exit, onHelix.position), (share - 1.0 + WRAP_END_SHARE) / WRAP_END_SHARE);
  }
  return helixPoint(share);
}

// The tube's vertex `side` round `centre`, its ring turned so `up` (projected across the run) is
// side 0; a run along `up` falls back to any square frame.
fn tubeVertex(centre: CurvePoint, up: vec3<f32>, side: u32) -> NucleosomeVertex {
  let run = normalize(centre.direction);
  let level = up - dot(up, run) * run;
  let helper = select(vec3<f32>(1.0, 0.0, 0.0), vec3<f32>(0.0, 1.0, 0.0), abs(run.x) > 0.9);
  let across = select(normalize(level), normalize(cross(run, helper)), dot(level, level) < 1e-6);
  let around = TAU * f32(side) / f32(TUBE_SIDES);
  let normal = cos(around) * across + sin(around) * cross(run, across);
  return NucleosomeVertex(centre.position + DNA_RADIUS_NM * normal, normal, 1.0);
}

// A wrap vertex of the nucleosome at `centreNm` turned by `rotation`, in the tile's nm.
fn wrapVertex(centreNm: vec3<f32>, rotation: vec4<f32>, ring: u32, side: u32) -> NucleosomeVertex {
  let local = tubeVertex(wrapPoint(f32(ring) / f32(WRAP_RINGS - 1u)), vec3<f32>(0.0, 0.0, 1.0), side);
  return NucleosomeVertex(centreNm + rotateByQuat(rotation, local.position), rotateByQuat(rotation, local.normal), 1.0);
}

// A vertex of the cap on the wrap's entry (`end` 0) or exit (1): its ring under side TUBE_SIDES, then
// the pole; half an ellipsoid on the end ring (the same spokes), CAP_HEIGHT_NM on along the run.
fn capVertex(centreNm: vec3<f32>, rotation: vec4<f32>, end: u32, index: u32) -> NucleosomeVertex {
  let curve = wrapPoint(f32(end));
  let onward = normalize(curve.direction) * select(-1.0, 1.0, end == 1u);
  let spoke = tubeVertex(curve, vec3<f32>(0.0, 0.0, 1.0), index % TUBE_SIDES).normal * CAP_COS;
  let atPole = index == TUBE_SIDES;
  let position = curve.position +
    select(DNA_RADIUS_NM * spoke + CAP_HEIGHT_NM * CAP_COS * onward, CAP_HEIGHT_NM * onward, atPole);
  let normal = select(normalize(spoke / DNA_RADIUS_NM + CAP_COS / CAP_HEIGHT_NM * onward), onward, atPole);
  return NucleosomeVertex(centreNm + rotateByQuat(rotation, position), rotateByQuat(rotation, normal), 1.0);
}

// The side-0 direction of a ring at a DNA end: the nucleosome's axis across the run.
fn endAcross(rotation: vec4<f32>, run: vec3<f32>) -> vec3<f32> {
  let up = rotateByQuat(rotation, vec3<f32>(0.0, 0.0, 1.0));
  return normalize(up - dot(up, run) * run);
}

// A vertex of the linker DNA into the nucleosome at `centreNm` from the one at `fromNm`, `reach` nm
// long. Its end rings are the two wraps' own end rings. Between, each ring's side 0 eases from one
// end's to the other's, the far one negated when they face apart: an even-sided ring is the same
// ring turned half round, so the twist stays under a quarter turn.
fn linkerVertex(fromNm: vec3<f32>, fromRotation: vec4<f32>, centreNm: vec3<f32>, rotation: vec4<f32>, reach: f32, ring: u32, side: u32) -> NucleosomeVertex {
  let out = rotateByQuat(fromRotation, frame.exitDirection.xyz);
  let into = rotateByQuat(rotation, frame.entryDirection.xyz);
  let start = endAcross(fromRotation, out);
  let end = endAcross(rotation, into);
  let facing = dot(start, end) >= 0.0;
  if (ring == 0u) {
    return wrapVertex(fromNm, fromRotation, WRAP_RINGS - 1u, side);
  }
  if (ring == LINKER_RINGS - 1u) {
    return wrapVertex(centreNm, rotation, 0u, select((side + TUBE_SIDES / 2u) % TUBE_SIDES, side, facing));
  }
  let along = f32(ring) / f32(LINKER_RINGS - 1u);
  let centre = hermitePoint(fromNm + rotateByQuat(fromRotation, frame.exitNm.xyz), out,
    centreNm + rotateByQuat(rotation, frame.entryNm.xyz), into, reach, along);
  return tubeVertex(centre, mix(start, select(-end, end, facing), along), side);
}

// A histone core vertex in the nucleosome's own frame.
fn coreVertex(index: u32) -> NucleosomeVertex {
  let ring = index / CORE_SIDES;
  let around = TAU * f32(index % CORE_SIDES) / f32(CORE_SIDES);
  let outward = vec3<f32>(cos(around), sin(around), 0.0);
  let profile = CORE_PROFILE[ring];
  let normal = CORE_NORMALS[ring];
  return NucleosomeVertex(
    profile.x * outward + vec3<f32>(0.0, 0.0, profile.y),
    normalize(normal.x * outward + vec3<f32>(0.0, 0.0, normal.y)),
    0.0,
  );
}
