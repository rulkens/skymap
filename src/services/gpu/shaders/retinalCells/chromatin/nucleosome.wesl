// retinalCells/chromatin/nucleosome.wesl — the nucleosome's shape from PDB 1KX5 (Davey 2002) as a small
// mesh made from the vertex index, in its own nm frame (z the superhelix axis, x the dyad, as the
// cube's items): a DNA tube along the 147 bp centreline and a squat histone core inside it. The
// centreline is fitted by fit_superhelix.py: radius 4.22 nm, 1.81 turns clockwise from −0.579 rad
// (the literature's 1.65 counts the core's own bp, the fit runs to the ends), rising at Luger's
// 2.39 nm a turn and flattening to the measured ±1.65 nm, and flaring out over its last 8 % to
// where the bake's linkers start (5.66 nm out). Topology mirrors nucleosomeMesh.constants.ts.

const TUBE_RINGS: u32 = 37u;
const TUBE_SIDES: u32 = 6u;
const CORE_RINGS: u32 = 8u;
const CORE_SIDES: u32 = 12u;
const HELIX_RADIUS_NM: f32 = 4.22;
const HELIX_END_RADIUS_NM: f32 = 5.66;
const HELIX_FLARE: f32 = 0.08;
const HELIX_START_RAD: f32 = -0.579;
const HELIX_TURNS: f32 = 1.814;
const HELIX_PITCH_NM: f32 = 2.39;
const HELIX_END_Z_NM: f32 = 1.65;
const DNA_RADIUS_NM: f32 = 1.0;
const TAU: f32 = 6.283185307;
// The farthest any of it reaches from the centre: the flared ends plus the DNA's radius.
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

// On the nucleosome's ellipsoid (a unit-sphere point), the wrap is the band outside the core's
// footprint: the core is 3.4 of the particle's 6 nm half width, so DNA from 0.55 out, softened;
// the groove between its two turns (at mid height, the turns 2.39 nm apart) shows the core.
fn paintedDna(unitPoint: vec3<f32>) -> f32 {
  let groove = 1.0 - 0.7 * exp(-unitPoint.z * unitPoint.z / (PAINTED_GROOVE * PAINTED_GROOVE));
  return smoothstep(0.5, 0.6, length(unitPoint.xy)) * groove;
}

// Mesh vertex `index`: the tube's rings first, then the core's.
fn nucleosomeVertex(index: u32) -> NucleosomeVertex {
  if (index < TUBE_RINGS * TUBE_SIDES) {
    let share = f32(index / TUBE_SIDES) / f32(TUBE_RINGS - 1u);
    let around = TAU * f32(index % TUBE_SIDES) / f32(TUBE_SIDES);
    let angle = HELIX_START_RAD - TAU * HELIX_TURNS * share;
    let flare = smoothstep(1.0 - HELIX_FLARE, 1.0, share) + 1.0 - smoothstep(0.0, HELIX_FLARE, share);
    let radius = mix(HELIX_RADIUS_NM, HELIX_END_RADIUS_NM, flare);
    let height = clamp(HELIX_PITCH_NM * HELIX_TURNS * (share - 0.5), -HELIX_END_Z_NM, HELIX_END_Z_NM);
    let outward = vec3<f32>(cos(angle), sin(angle), 0.0);
    // The ring lies across the wrap's run, which is all but level (5° of slope): radial and up.
    let normal = cos(around) * outward + vec3<f32>(0.0, 0.0, sin(around));
    return NucleosomeVertex(radius * outward + vec3<f32>(0.0, 0.0, height) + DNA_RADIUS_NM * normal, normal, 1.0);
  }
  let core = index - TUBE_RINGS * TUBE_SIDES;
  let ring = core / CORE_SIDES;
  let around = TAU * f32(core % CORE_SIDES) / f32(CORE_SIDES);
  let outward = vec3<f32>(cos(around), sin(around), 0.0);
  let profile = CORE_PROFILE[ring];
  let normal = CORE_NORMALS[ring];
  return NucleosomeVertex(
    profile.x * outward + vec3<f32>(0.0, 0.0, profile.y),
    normalize(normal.x * outward + vec3<f32>(0.0, 0.0, normal.y)),
    0.0,
  );
}
