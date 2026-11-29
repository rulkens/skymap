// eye/tissueStructure.wesl — the inside of each tissue on the cut face, as albedo and the relief of
// the cut. Layering that really is a surface of revolution (retinal bands, corneal layers, lens
// shells) follows the depth through the tissue (0 outer face, 1 inner face); every grain, cell,
// vessel and fold is 3D noise of the point itself, so sliding the cut shows other ones, as slicing
// real tissue would. Steps are box-filtered and every pattern fades between 3 and 1 pixels per
// feature. Real scales at each tissue's nominal thickness. Tags: [V] read in the source, [S]
// secondary, [M] from memory. Cost per pixel in 3D noise evaluations (8 hashes each): cornea 2,
// sclera 3, choroid 1, retina up to 3 (one per kind of band it is in), ciliary 3, iris 3, lens
// cortex 2, lens nucleus 1; plus at most 3 sines.

import package::lib::math::TAU;
import package::lib::util::hashAvalanche;

// Each tissue's coordinates at one pixel; `depthPx` is the pixel's footprint in depth.
struct TissueCoords {
  depth: f32,
  depthPx: f32,
  alongMm: f32,
  axisMm: f32,
  polarRad: f32,
  pointMm: vec3<f32>,
  // Unit, from the tissue's centre out through its outer face.
  outward: vec3<f32>,
  pixelMm: f32,
};

struct TissueSection {
  albedo: vec3<f32>,
  // The cut's height off the plane: proud bundles up, open lumens and pits down.
  reliefMm: f32,
};

// Nominal thickness (mm) by tissue id: depth 1 is this deep. Fluids and outside are never shaded.
const NOMINAL_THICKNESS_MM = array<f32, 13>(
  1.0,
  0.55, // cornea: the sidecar's layer table summed [S]
  0.60, // sclera: 0.42 to 0.94 mm, Vurgese 2012 [V]
  0.20, // choroid: Margolis & Spaide 2009 [S]
  0.30, // retina: the layer table below summed, about 3 mm from the fovea [M]
  0.80, // ciliary body at its muscle [M]
  0.40, // iris [M]
  0.55, // lens cortex, rescaled front to back below (Dubbelman 2003 [M])
  1.50, // lens nucleus, boundary to centre [M]
  1.0, 1.0, 1.0, 1.0,
);

// A freshly cut wet face by tissue id: lobe blur (rad), head-on reflectance ((n - 1)^2 / (n + 1)^2),
// the fluid film's weight, the lobe's stretch along the wall. Index: Gullstrand's eye [S]; the
// rest [M]: the fluid-rich tissues hold a film, the dense sclera is drier and fibre-grained.
const TISSUE_SURFACE = array<vec4<f32>, 13>(
  vec4<f32>(0.0),
  vec4<f32>(0.10, 0.025, 0.35, 0.0), // cornea, n 1.376 [S]
  vec4<f32>(0.30, 0.029, 0.12, 0.35), // sclera, n about 1.41 [M]
  vec4<f32>(0.22, 0.025, 0.45, 0.0), // choroid, blood-soaked [M]
  vec4<f32>(0.14, 0.023, 0.55, 0.0), // retina, n about 1.36, gel-soft [M]
  vec4<f32>(0.28, 0.025, 0.25, 0.0), // ciliary muscle [M]
  vec4<f32>(0.5, 0.025, 0.0, 0.0), // iris stroma: a loose mesh, cut rough, the fluid drawn into it [M]
  vec4<f32>(0.07, 0.026, 0.50, 0.0), // lens cortex, n 1.386 [S]
  vec4<f32>(0.07, 0.029, 0.40, 0.0), // lens nucleus, n 1.406 [S]
  vec4<f32>(0.0), vec4<f32>(0.0), vec4<f32>(0.0), vec4<f32>(0.0),
);

// Cornea, outer to inner, um: epithelium, Bowman's layer, stroma, Descemet's, endothelium
// (tissue-map.json `cornea_um`, Reinstein 2008 [S]).
const CORNEA_LAYER_UM = array<f32, 5>(53.0, 12.0, 470.0, 10.0, 5.0);
const CORNEA_LAYER_TONE = array<f32, 5>(1.12, 1.26, 0.96, 1.24, 0.76);
const STROMA_LAMELLA_UM: f32 = 2.0; // collagen lamella, 1.5-2.5 um [M]
const KERATOCYTE_UM = vec2<f32>(100.0, 12.0); // flat cells between lamellae, about 100 um across [M]
const EPITHELIAL_CELL_UM: f32 = 9.0; // basal cells [M]
// Relief, um: lamella ridges, keratocyte pits, epithelial cell domes [M].
const CORNEA_RELIEF_UM = vec3<f32>(0.15, 0.6, 0.4);

// Sclera: interwoven collagen bundles, coarser and wavier than the cornea's [M, Watson & Young 2004].
const SCLERA_BUNDLE_UM = vec2<f32>(260.0, 12.0);
const SCLERA_LAMELLA_UM = vec2<f32>(600.0, 50.0);
const SCLERA_WEAVE_UM = vec2<f32>(300.0, 80.0); // the bundles' wander, 3 bundles deep: they interlace
const SCLERA_WEAVE_BUNDLES: f32 = 3.0;
const LAMINA_FUSCA_UM: f32 = 25.0; // pigmented inner face [M]
const LAMINA_FUSCA_TONE = vec3<f32>(0.62, 0.5, 0.4);
const SCLERA_RELIEF_UM = vec2<f32>(2.5, 1.5); // bundles stand proud of the gaps, lamellae of each other [M]

// Choroid, outer to inner, um at 200 um: suprachoroid, Haller's large vessels, Sattler's medium
// ones, the choriocapillaris and Bruch's membrane [M, Hogan 1971].
const CHOROID_TIER_EDGES_UM = array<f32, 5>(20.0, 120.0, 180.0, 194.0, 197.0);
// Per vessel tier: lumen diameter and spacing, um [M].
const CHOROID_TIER_VESSEL_UM = array<vec2<f32>, 3>(vec2<f32>(70.0, 110.0), vec2<f32>(32.0, 48.0), vec2<f32>(11.0, 20.0));
const CHOROID_STROMA_TONE = vec3<f32>(0.62, 0.6, 0.6);
const CHOROID_BLOOD_TONE = vec3<f32>(1.9, 0.95, 0.95);
const CHOROID_BRUCH_TONE = vec3<f32>(2.2, 2.4, 2.6);
const CHOROID_LUMEN_SHARE: f32 = 0.45; // a tier's mean lumen cover at these sizes, what it fades to
const LUMEN_HOLLOW: f32 = 0.5; // an open lumen's depth, in radii [M]
// The 3D noise's mean slope across a face, per cell (sampled): |noise| over it is the distance to
// its zero set, in cells, which is where the vessels run.
const NOISE_SLOPE: f32 = 0.8;

// Retina, outer (choroid side) to inner, um about 3 mm from the fovea: pigment epithelium,
// photoreceptor segments, outer nuclear, outer plexiform, inner nuclear, inner plexiform, ganglion
// cells, nerve fibres [M, Ooto 2010 OCT segmentation; Curcio 1990]. One proportion table: toward the
// fovea the inner layers thin out and the outer nuclear thickens, which this does not follow.
const RETINA_LAYER_UM = array<f32, 8>(14.0, 55.0, 70.0, 25.0, 35.0, 35.0, 35.0, 31.0);
const RETINA_LAYER_TONE = array<vec3<f32>, 8>(
  vec3<f32>(0.2, 0.26, 0.36),
  vec3<f32>(1.14, 1.24, 1.3),
  vec3<f32>(0.8, 0.82, 0.86),
  vec3<f32>(1.12, 1.16, 1.2),
  vec3<f32>(0.84, 0.86, 0.9),
  vec3<f32>(1.12, 1.16, 1.2),
  vec3<f32>(0.92, 0.94, 0.96),
  vec3<f32>(1.08, 1.16, 1.24),
);
// Nucleus size by layer (0: no nuclei), um [M]: rod and cone nuclei, bipolar and amacrine, ganglion.
const RETINA_NUCLEUS_UM = array<f32, 8>(0.0, 0.0, 6.0, 0.0, 8.0, 0.0, 12.0, 0.0);
const PHOTORECEPTOR_UM = vec2<f32>(2.5, 55.0); // rod and cone segments side by side, standing radially [M]
const NERVE_FIBRE_UM = vec2<f32>(60.0, 4.0); // axon bundles running along the wall [M]
const RETINA_RELIEF_UM = vec3<f32>(0.5, 0.4, 0.2); // nuclei, axon bundles, segments [M]

// Lens: fibre cells in onion shells round the nucleus, a capsule over them [M].
const LENS_FIBRE_UM: f32 = 5.0;
const LENS_ZONE_UM: f32 = 120.0; // the slit lamp's cortical zones
const LENS_ZONE_WANDER_UM = vec2<f32>(800.0, 200.0);
const LENS_GRAIN_UM = vec2<f32>(30.0, 8.0); // fibre cells in bundles, 10 um wide [M]
const LENS_CORTEX_FRONT_MM: f32 = 0.70; // Dubbelman 2003 [M], as tissueAnatomy.py
const LENS_CORTEX_BACK_MM: f32 = 0.40;
const LENS_CAPSULE_UM = vec3<f32>(14.0, 7.0, 4.0); // front, equator, back: tissue-map.json [M]
const NUCLEUS_SHELL_UM: f32 = 12.0; // compacted fibres, coarser than the 8-bit depth can place finer
const NUCLEUS_GRAIN_UM = vec2<f32>(60.0, 20.0);
const NUCLEUS_ZONE_EDGES = vec2<f32>(0.55, 0.85); // fetal, embryonic nucleus [M]
const LENS_RELIEF_UM = vec2<f32>(0.3, 0.4); // fibre shells ridged, bundles [M]

// Ciliary body, outer (sclera) to inner, as depth: supraciliary lamina, longitudinal muscle,
// circular muscle, stroma, pigmented then clear epithelium [M, Hogan 1971].
const CILIARY_LAYER_EDGES = array<f32, 5>(0.05, 0.32, 0.58, 0.92, 0.975);
const CILIARY_LAYER_TONE = array<vec3<f32>, 6>(
  vec3<f32>(0.7),
  vec3<f32>(1.55, 1.2, 1.1),
  vec3<f32>(1.4, 1.12, 1.05),
  vec3<f32>(1.0),
  vec3<f32>(0.45),
  vec3<f32>(2.2, 2.0, 1.9),
);
const CILIARY_FIBRE_UM = vec2<f32>(250.0, 8.0); // longitudinal fibres, along the sclera
const CILIARY_BUNDLE_UM: f32 = 35.0; // circular bundles, cut across
// The major processes, the mesh's (ciliary_body.py `PROCESS_COUNT`, parity test), shared with
// ciliaryFragment.wesl: an integer, so the folds close round.
const CILIARY_PROCESS_COUNT: f32 = 74.0;
const CILIARY_FOLD_DEPTH: f32 = 0.05;
// Each crest wanders by up to this share of a fold, over noise cells this size (mm) [M].
const CILIARY_CREST_WANDER: f32 = 0.25;
const CILIARY_WANDER_MM: f32 = 0.8;
const CILIARY_RELIEF_UM: f32 = 1.0;
// The folded pars plicata: its first 2 mm behind the iris root [M], as arc along the globe wall
// (the root sits at about 7 mm on the cut face's arc); the pars plana behind it is smooth.
const CILIARY_PLICATA_END_MM = vec2<f32>(8.6, 9.4);

// Iris, front to back, as depth: anterior border layer, stroma, muscle, pigment epithelium [M].
const IRIS_LAYER_EDGES = vec3<f32>(0.05, 0.8, 0.9);
const IRIS_WEAVE_UM = vec2<f32>(120.0, 20.0); // collagen and vessels running radially
const IRIS_FAN_MM: f32 = 4.0; // the radius at which the weave's cross-section has that size
const IRIS_CRYPT_UM: f32 = 150.0; // the crypts' open gaps
const IRIS_CRYPT_DEPTH = vec2<f32>(0.3, 0.55); // holes from the front, closing by mid-stroma [M]
// The stroma is translucent: the black epithelium behind shows through it, darkening the cut by up
// to this share over about this much stroma above it [M].
const IRIS_PIGMENT_SHOW: f32 = 0.6;
const IRIS_PIGMENT_SHOW_UM: f32 = 100.0;
const IRIS_SPHINCTER_DEPTH = vec2<f32>(0.6, 0.88);
const IRIS_SPHINCTER_REACH_MM: f32 = 0.85; // from the pupil margin [M]
// The pupil margin in the tissue map, which the cut face reads (tissue-map.json
// `rest_pupil_radius_mm`, the whole_eye.py profile's): not optics.wesl's PUPIL_RADIUS_REST_MM, the
// mesh's fitted waist (2.01), since the sphincter must sit where the map's iris ends.
const TISSUE_MAP_PUPIL_MM: f32 = 2.056;
const IRIS_SPHINCTER_TONE = vec3<f32>(1.45, 1.05, 0.95);
const IRIS_PIGMENT_TONE = vec3<f32>(0.22, 0.12, 0.08);
const IRIS_MUSCLE_CELL_UM: f32 = 20.0;
const IRIS_RELIEF_UM = vec2<f32>(6.0, 1.0); // crypts sink, the weave ridges [M]

const UM_PER_MM: f32 = 1000.0;
// `integerHash3`'s strides: one cell's neighbour is one add away.
const HASH_STRIDE = vec3<u32>(374761393u, 668265263u, 2246822519u);
// Depth's direction in noise space: off the lattice's axes, so no stratum lines up with them.
const DEPTH_AXIS = vec3<f32>(0.6, 0.48, 0.64);

// The share of the pixel's footprint past `edge`: a step box-filtered over `footprint`.
fn pastEdge(value: f32, edge: f32, footprint: f32) -> f32 {
  return clamp((value - edge) / max(footprint, 1e-6) + 0.5, 0.0, 1.0);
}

// 1 while a feature spans 3 pixels or more, 0 at 1 pixel.
fn resolved(featureSize: f32, footprint: f32) -> f32 {
  return clamp(0.5 * featureSize / max(footprint, 1e-9) - 0.5, 0.0, 1.0);
}

fn cornerValue(word: u32) -> f32 {
  return f32(hashAvalanche(word)) / 4294967295.0;
}

fn cornerPair(word: u32, ease: f32) -> f32 {
  return mix(cornerValue(word), cornerValue(word + HASH_STRIDE.x), ease);
}

// Smooth 3D lattice noise in -1..1, one cell per unit.
fn latticeNoise3(point: vec3<f32>) -> f32 {
  let cell = floor(point);
  let inCell = point - cell;
  let ease = inCell * inCell * (3.0 - 2.0 * inCell);
  let strides = bitcast<vec3<u32>>(vec3<i32>(cell)) * HASH_STRIDE;
  let low = strides.x + strides.y + strides.z;
  let high = low + HASH_STRIDE.z;
  let lowSheet = mix(cornerPair(low, ease.x), cornerPair(low + HASH_STRIDE.y, ease.x), ease.y);
  let highSheet = mix(cornerPair(high, ease.x), cornerPair(high + HASH_STRIDE.y, ease.x), ease.y);
  return 2.0 * mix(lowSheet, highSheet, ease.z) - 1.0;
}

// The point moved `depthUm` out along the tissue's radial, in um.
fn footUm(coords: TissueCoords, depthUm: f32) -> vec3<f32> {
  return (coords.pointMm + coords.outward * (depthUm / UM_PER_MM)) * UM_PER_MM;
}

// Noise space for cells `cellUm` (along the faces, through the depth): along them the point's
// foot on the outer face, through them a fixed axis, so strata stay parallel however the wall bends.
fn strataPoint(coords: TissueCoords, depthUm: f32, cellUm: vec2<f32>) -> vec3<f32> {
  return footUm(coords, depthUm) / cellUm.x + DEPTH_AXIS * (depthUm / cellUm.y);
}

// Strata noise faded by whichever axis aliases first; `footprintUm` likewise.
fn strataNoise(coords: TissueCoords, depthUm: f32, footprintUm: vec2<f32>, cellUm: vec2<f32>, seed: f32) -> f32 {
  let fade = min(resolved(cellUm.x, footprintUm.x), resolved(cellUm.y, footprintUm.y));
  if (fade <= 0.0) {
    return 0.0;
  }
  return fade * latticeNoise3(strataPoint(coords, depthUm, cellUm) + seed);
}

// Round cells `cellUm` across, faded.
fn solidNoise(coords: TissueCoords, footprintUm: f32, cellUm: f32, seed: f32) -> f32 {
  let fade = resolved(cellUm, footprintUm);
  if (fade <= 0.0) {
    return 0.0;
  }
  return fade * latticeNoise3(coords.pointMm * (UM_PER_MM / cellUm) + seed);
}

fn corneaTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>) -> vec4<f32> {
  var tone = 0.0;
  var start = 0.0;
  var epithelium = 0.0;
  var stroma = 0.0;
  for (var layer = 0u; layer < 5u; layer++) {
    let end = start + CORNEA_LAYER_UM[layer];
    let share = select(1.0, pastEdge(depthUm, start, umPx.y), layer > 0u) - select(0.0, pastEdge(depthUm, end, umPx.y), layer < 4u);
    tone += CORNEA_LAYER_TONE[layer] * share;
    epithelium = select(epithelium, share, layer == 0u);
    stroma = select(stroma, share, layer == 2u);
    start = end;
  }
  let lamellae = sin(TAU * depthUm / STROMA_LAMELLA_UM) * resolved(0.5 * STROMA_LAMELLA_UM, umPx.y);
  let keratocytes = strataNoise(coords, depthUm, umPx, KERATOCYTE_UM, 0.0);
  let cells = solidNoise(coords, umPx.x, EPITHELIAL_CELL_UM, 7.0);
  let relief = stroma * (CORNEA_RELIEF_UM.x * lamellae - CORNEA_RELIEF_UM.y * max(keratocytes, 0.0))
    + epithelium * CORNEA_RELIEF_UM.z * cells;
  return vec4<f32>(vec3<f32>(tone + stroma * (0.03 * lamellae + 0.08 * keratocytes) + epithelium * 0.06 * cells), relief);
}

fn scleraTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>, thicknessUm: f32) -> vec4<f32> {
  // Ridged: the bright crest of each noise cell reads as one bundle's edge, not as a blotch.
  let weaveUm = SCLERA_WEAVE_BUNDLES * SCLERA_BUNDLE_UM.y * strataNoise(coords, depthUm, vec2<f32>(0.0), SCLERA_WEAVE_UM, 11.0);
  let fade = min(resolved(SCLERA_BUNDLE_UM.x, umPx.x), resolved(SCLERA_BUNDLE_UM.y, umPx.y));
  let ridge = fade * (0.5 - abs(latticeNoise3(strataPoint(coords, depthUm + weaveUm, SCLERA_BUNDLE_UM))));
  let lamellae = strataNoise(coords, depthUm, umPx, SCLERA_LAMELLA_UM, 23.0);
  let fusca = pastEdge(depthUm, thicknessUm - LAMINA_FUSCA_UM, umPx.y);
  let tone = (1.0 + 0.16 * ridge + 0.04 * lamellae) * mix(vec3<f32>(1.0), LAMINA_FUSCA_TONE, fusca);
  return vec4<f32>(tone, SCLERA_RELIEF_UM.x * ridge + SCLERA_RELIEF_UM.y * lamellae);
}

// One vessel tier: vessels run along the zero set of a noise over the tier's middle surface, so
// they are tubes through the solid that a cut shows across, along, or not at all. x: lumen cover,
// y: the open lumen's depth, um.
fn lumen(coords: TissueCoords, depthUm: f32, footprintUm: f32, tier: u32) -> vec2<f32> {
  let vessel = CHOROID_TIER_VESSEL_UM[tier];
  let radius = 0.5 * vessel.x;
  let middleUm = 0.5 * (CHOROID_TIER_EDGES_UM[tier] + CHOROID_TIER_EDGES_UM[tier + 1u]);
  let onMiddle = footUm(coords, depthUm - middleUm) / vessel.y + 17.0 * f32(tier);
  let acrossUm = abs(latticeNoise3(onMiddle)) / NOISE_SLOPE * vessel.y;
  let reach = length(vec2<f32>(acrossUm, depthUm - middleUm)) / radius;
  let cover = clamp(0.5 - (reach - 1.0) * radius / footprintUm, 0.0, 1.0);
  let fade = resolved(vessel.x, footprintUm);
  return vec2<f32>(mix(CHOROID_LUMEN_SHARE, cover, fade), fade * LUMEN_HOLLOW * radius * sqrt(max(1.0 - reach * reach, 0.0)));
}

fn choroidTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>) -> vec4<f32> {
  let footprintUm = max(max(umPx.x, umPx.y), 1e-6);
  // Only the tier this depth is in has vessels here; each lumen stays inside its tier.
  var tier = 3u;
  for (var edge = 3u; edge > 0u; edge--) {
    tier = select(tier, edge - 1u, depthUm < CHOROID_TIER_EDGES_UM[edge]);
  }
  var blood = vec2<f32>(0.0);
  if (tier < 3u && depthUm >= CHOROID_TIER_EDGES_UM[0]) {
    blood = lumen(coords, depthUm, footprintUm, tier);
  }
  let suprachoroid = 1.0 - pastEdge(depthUm, CHOROID_TIER_EDGES_UM[0], umPx.y);
  let bruch = pastEdge(depthUm, CHOROID_TIER_EDGES_UM[3], umPx.y) - pastEdge(depthUm, CHOROID_TIER_EDGES_UM[4], umPx.y);
  let stroma = mix(CHOROID_STROMA_TONE, 0.8 * CHOROID_STROMA_TONE, suprachoroid);
  return vec4<f32>(mix(mix(stroma, CHOROID_BLOOD_TONE, blood.x), CHOROID_BRUCH_TONE, bruch), -blood.y);
}

// The retina's bands by depth. OCT seam: near the fovea the OCTA-500 volume is to replace this
// table (its proportions change there); until then one table holds everywhere.
fn retinaTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>) -> vec4<f32> {
  var tone = vec3<f32>(0.0);
  var start = 0.0;
  var nucleusUm = 0.0;
  var nuclear = 0.0;
  var segments = 0.0;
  var fibres = 0.0;
  for (var layer = 0u; layer < 8u; layer++) {
    let end = start + RETINA_LAYER_UM[layer];
    let share = select(1.0, pastEdge(depthUm, start, umPx.y), layer > 0u) - select(0.0, pastEdge(depthUm, end, umPx.y), layer < 7u);
    tone += RETINA_LAYER_TONE[layer] * share;
    nuclear += select(0.0, share, RETINA_NUCLEUS_UM[layer] > 0.0);
    nucleusUm = select(nucleusUm, RETINA_NUCLEUS_UM[layer], depthUm >= start && RETINA_NUCLEUS_UM[layer] > 0.0);
    segments = select(segments, share, layer == 1u);
    fibres = select(fibres, share, layer == 7u);
    start = end;
  }
  var nuclei = 0.0;
  if (nuclear > 0.0) {
    nuclei = solidNoise(coords, umPx.x, max(nucleusUm, 1.0), 3.0);
  }
  var striation = 0.0;
  if (segments > 0.0) {
    striation = strataNoise(coords, depthUm, umPx, PHOTORECEPTOR_UM, 5.0);
  }
  var axons = 0.0;
  if (fibres > 0.0) {
    axons = strataNoise(coords, depthUm, umPx, NERVE_FIBRE_UM, 9.0);
  }
  let relief = RETINA_RELIEF_UM.x * nuclear * nuclei + RETINA_RELIEF_UM.y * fibres * axons + RETINA_RELIEF_UM.z * segments * striation;
  return vec4<f32>(tone * (1.0 + 0.12 * nuclear * nuclei + 0.06 * segments * striation + 0.06 * fibres * axons), relief);
}

fn lensCortexTone(coords: TissueCoords, pixelUm: f32) -> vec4<f32> {
  // The cortex is thicker in front than behind; its capsule thins from front to back.
  let front = 0.5 + 0.5 * cos(coords.polarRad);
  let thicknessUm = mix(LENS_CORTEX_BACK_MM, LENS_CORTEX_FRONT_MM, front) * UM_PER_MM;
  let depthUm = coords.depth * thicknessUm;
  let depthPxUm = coords.depthPx * thicknessUm;
  let toEquator = coords.polarRad / (0.25 * TAU);
  let capsuleUm = select(mix(LENS_CAPSULE_UM.y, LENS_CAPSULE_UM.z, toEquator - 1.0), mix(LENS_CAPSULE_UM.x, LENS_CAPSULE_UM.y, toEquator), toEquator < 1.0);
  let capsule = 1.0 - pastEdge(depthUm, capsuleUm, depthPxUm);
  let fibres = sin(TAU * depthUm / LENS_FIBRE_UM) * resolved(0.5 * LENS_FIBRE_UM, depthPxUm);
  let zoneWander = 0.3 * strataNoise(coords, depthUm, vec2<f32>(0.0), LENS_ZONE_WANDER_UM, 13.0);
  let zones = sin(TAU * (depthUm / LENS_ZONE_UM + zoneWander)) * resolved(0.5 * LENS_ZONE_UM, depthPxUm);
  let grain = strataNoise(coords, depthUm, vec2<f32>(pixelUm, depthPxUm), LENS_GRAIN_UM, 17.0);
  let tone = mix(1.0 + 0.035 * fibres + 0.045 * zones + 0.025 * grain, 1.22, capsule);
  return vec4<f32>(vec3<f32>(tone), (1.0 - capsule) * (LENS_RELIEF_UM.x * fibres + LENS_RELIEF_UM.y * grain));
}

fn lensNucleusTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>) -> vec4<f32> {
  let shells = sin(TAU * depthUm / NUCLEUS_SHELL_UM) * resolved(0.5 * NUCLEUS_SHELL_UM, umPx.y);
  let grain = strataNoise(coords, depthUm, umPx, NUCLEUS_GRAIN_UM, 19.0);
  let fetal = pastEdge(coords.depth, NUCLEUS_ZONE_EDGES.x, coords.depthPx);
  let embryonic = pastEdge(coords.depth, NUCLEUS_ZONE_EDGES.y, coords.depthPx);
  let tone = (1.0 + 0.03 * shells + 0.02 * grain) * (1.0 - 0.06 * fetal - 0.06 * embryonic);
  return vec4<f32>(vec3<f32>(tone), LENS_RELIEF_UM.x * shells + LENS_RELIEF_UM.y * grain);
}

fn ciliaryTone(coords: TissueCoords, depthUm: f32, umPx: vec2<f32>) -> vec4<f32> {
  // The processes fold the inner face: its two epithelial edges ride each fold, which sits at its
  // own azimuth, so a cut at another angle crosses other folds.
  let plicata = 1.0 - smoothstep(CILIARY_PLICATA_END_MM.x, CILIARY_PLICATA_END_MM.y, coords.alongMm);
  let wander = CILIARY_CREST_WANDER * latticeNoise3(coords.pointMm / CILIARY_WANDER_MM + 29.0);
  let crest = 0.5 + 0.5 * cos(CILIARY_PROCESS_COUNT * atan2(coords.pointMm.y, coords.pointMm.x) + TAU * wander);
  let foldUm = TAU * coords.axisMm * UM_PER_MM / CILIARY_PROCESS_COUNT;
  let fold = plicata * CILIARY_FOLD_DEPTH * (2.0 * crest * crest - 1.0) * resolved(foldUm, umPx.x);
  var tone = vec3<f32>(0.0);
  var longitudinal = 0.0;
  var circular = 0.0;
  for (var layer = 0u; layer < 6u; layer++) {
    let lower = select(0.0, CILIARY_LAYER_EDGES[max(layer, 1u) - 1u] + select(0.0, fold, layer >= 4u), layer > 0u);
    let upper = select(1.0, CILIARY_LAYER_EDGES[min(layer, 4u)] + select(0.0, fold, layer >= 3u), layer < 5u);
    let share = select(1.0, pastEdge(coords.depth, lower, coords.depthPx), layer > 0u) - select(0.0, pastEdge(coords.depth, upper, coords.depthPx), layer < 5u);
    tone += CILIARY_LAYER_TONE[layer] * share;
    longitudinal = select(longitudinal, share, layer == 1u);
    circular = select(circular, share, layer == 2u);
  }
  let fibres = strataNoise(coords, depthUm, umPx, CILIARY_FIBRE_UM, 31.0);
  let bundles = solidNoise(coords, umPx.x, CILIARY_BUNDLE_UM, 37.0);
  let grain = longitudinal * fibres + circular * bundles;
  return vec4<f32>(tone * (1.0 + 0.14 * grain), CILIARY_RELIEF_UM * grain);
}

fn irisTone(coords: TissueCoords, pixelUm: f32) -> vec4<f32> {
  let border = 1.0 - pastEdge(coords.depth, IRIS_LAYER_EDGES.x, coords.depthPx);
  let pigment = pastEdge(coords.depth, IRIS_LAYER_EDGES.z, coords.depthPx);
  let muscle = pastEdge(coords.depth, IRIS_LAYER_EDGES.y, coords.depthPx) - pigment;
  // The weave runs out from the pupil: long along the radius, fine round it and through the
  // depth, its cross-section fanning out with the radius.
  let fanUm = vec3<f32>(coords.pointMm.xy * (IRIS_FAN_MM / max(coords.axisMm, 1e-3)), coords.pointMm.z) * UM_PER_MM;
  let weaveFade = resolved(IRIS_WEAVE_UM.y, pixelUm);
  let weave = weaveFade * latticeNoise3(fanUm / IRIS_WEAVE_UM.y + DEPTH_AXIS * (coords.axisMm * UM_PER_MM / IRIS_WEAVE_UM.x));
  // Sparse dark gaps rather than a symmetric mottle: only the noise's top fifth opens a crypt.
  let crypts = smoothstep(0.35, 0.65, solidNoise(coords, pixelUm, IRIS_CRYPT_UM, 41.0))
    * (1.0 - smoothstep(IRIS_CRYPT_DEPTH.x, IRIS_CRYPT_DEPTH.y, coords.depth));
  let nearMargin = 1.0 - smoothstep(IRIS_SPHINCTER_REACH_MM - 0.15, IRIS_SPHINCTER_REACH_MM + 0.15, coords.axisMm - TISSUE_MAP_PUPIL_MM);
  let sphincter = nearMargin * (pastEdge(coords.depth, IRIS_SPHINCTER_DEPTH.x, coords.depthPx) - pastEdge(coords.depth, IRIS_SPHINCTER_DEPTH.y, coords.depthPx));
  let cells = solidNoise(coords, pixelUm, IRIS_MUSCLE_CELL_UM, 43.0);
  let abovePigmentUm = max(IRIS_LAYER_EDGES.z - coords.depth, 0.0) * NOMINAL_THICKNESS_MM[6] * UM_PER_MM;
  let stroma = (1.0 + 0.14 * weave - 0.35 * crypts) * (1.0 - 0.18 * border) * (1.0 - 0.25 * muscle)
    * (1.0 - IRIS_PIGMENT_SHOW * exp(-abovePigmentUm / IRIS_PIGMENT_SHOW_UM));
  let withSphincter = mix(vec3<f32>(stroma), IRIS_SPHINCTER_TONE * (1.0 + 0.1 * cells), sphincter);
  let relief = (1.0 - pigment) * (IRIS_RELIEF_UM.y * weave - IRIS_RELIEF_UM.x * crypts);
  return vec4<f32>(mix(withSphincter, IRIS_PIGMENT_TONE, pigment), relief);
}

// The structure at a point of a tissue's cut face, as a tone on its flat look, and the relief.
fn tissueSection(tissue: u32, coords: TissueCoords) -> TissueSection {
  let thicknessUm = NOMINAL_THICKNESS_MM[min(tissue, 12u)] * UM_PER_MM;
  let depthUm = coords.depth * thicknessUm;
  let umPx = vec2<f32>(coords.pixelMm * UM_PER_MM, coords.depthPx * thicknessUm);
  var look = vec4<f32>(1.0, 1.0, 1.0, 0.0);
  switch (tissue) {
    case 1u: { look = corneaTone(coords, depthUm, umPx); }
    case 2u: { look = scleraTone(coords, depthUm, umPx, thicknessUm); }
    case 3u: { look = choroidTone(coords, depthUm, umPx); }
    case 4u: { look = retinaTone(coords, depthUm, umPx); }
    case 5u: { look = ciliaryTone(coords, depthUm, umPx); }
    case 6u: { look = irisTone(coords, umPx.x); }
    case 7u: { look = lensCortexTone(coords, umPx.x); }
    case 8u: { look = lensNucleusTone(coords, depthUm, umPx); }
    default: {}
  }
  return TissueSection(look.rgb, look.w / UM_PER_MM);
}
