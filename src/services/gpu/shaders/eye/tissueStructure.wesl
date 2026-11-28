// eye/tissueStructure.wesl — the inside of each tissue on the cut face, faked from its coordinates:
// depth through it (0 outer face, 1 inner face), arc along it, the distance from the optical axis.
// Layers are box-filtered steps in depth, so a band thinner than a pixel averages in; every pattern
// fades out between 3 and 1 pixels per feature, so nothing shimmers and the far face reads flat.
// Real scales below, at each tissue's nominal thickness: a thicker stretch of wall stretches its
// pattern with it. Tags: [V] read in the source, [S] secondary, [M] from memory. Cost per pixel,
// in lattice-noise evaluations (4 hashes each): cornea 2, sclera 3, choroid 1 hash pair x 2,
// retina 2, lens cortex 1, lens nucleus 0, ciliary 2, iris 3; plus at most 2 sines.

import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// Each tissue's coordinates at one pixel; `*Px` is the pixel's footprint in the same unit.
struct TissueCoords {
  depth: f32,
  depthPx: f32,
  alongMm: f32,
  alongPx: f32,
  axisMm: f32,
  polarRad: f32,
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

// Cornea, outer to inner, um: epithelium, Bowman's layer, stroma, Descemet's, endothelium
// (tissue-map.json `cornea_um`, Reinstein 2008 [S]).
const CORNEA_LAYER_UM = array<f32, 5>(53.0, 12.0, 470.0, 10.0, 5.0);
const CORNEA_LAYER_TONE = array<f32, 5>(1.12, 1.26, 0.96, 1.24, 0.76);
const STROMA_LAMELLA_UM: f32 = 2.0; // collagen lamella, 1.5-2.5 um [M]
const KERATOCYTE_UM = vec2<f32>(100.0, 12.0); // flat cells between lamellae, about 100 um across [M]
const EPITHELIAL_CELL_UM: f32 = 9.0; // basal cells [M]

// Sclera: interwoven collagen bundles, coarser and wavier than the cornea's [M, Watson & Young 2004].
const SCLERA_BUNDLE_UM = vec2<f32>(260.0, 12.0);
const SCLERA_LAMELLA_UM = vec2<f32>(600.0, 50.0);
const SCLERA_WEAVE_UM = vec2<f32>(300.0, 80.0); // the bundles' wander, 1.5 bundles deep
const LAMINA_FUSCA_UM: f32 = 25.0; // pigmented inner face [M]
const LAMINA_FUSCA_TONE = vec3<f32>(0.62, 0.5, 0.4);

// Choroid, outer to inner, um at 200 um: suprachoroid, Haller's large vessels, Sattler's medium
// ones, the choriocapillaris and Bruch's membrane [M, Hogan 1971].
const CHOROID_TIER_EDGES_UM = array<f32, 5>(20.0, 120.0, 180.0, 194.0, 197.0);
// Per vessel tier: lumen diameter and spacing along the wall, um [M].
const CHOROID_TIER_VESSEL_UM = array<vec2<f32>, 3>(vec2<f32>(70.0, 110.0), vec2<f32>(32.0, 48.0), vec2<f32>(11.0, 20.0));
const CHOROID_STROMA_TONE = vec3<f32>(0.62, 0.6, 0.6);
const CHOROID_BLOOD_TONE = vec3<f32>(1.9, 0.95, 0.95);
const CHOROID_BRUCH_TONE = vec3<f32>(2.2, 2.4, 2.6);
const CHOROID_LUMEN_SHARE: f32 = 0.35; // a tier's mean lumen cover, what it fades to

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
const PHOTORECEPTOR_UM: f32 = 2.5; // rod and cone segments side by side [M]
const NERVE_FIBRE_UM = vec2<f32>(60.0, 4.0); // axon bundles running along the wall [M]

// Lens: fibre cells in onion shells round the nucleus, a capsule over them [M].
const LENS_FIBRE_UM: f32 = 5.0;
const LENS_ZONE_UM: f32 = 120.0; // the slit lamp's cortical zones
const LENS_CORTEX_FRONT_MM: f32 = 0.70; // Dubbelman 2003 [M], as tissueAnatomy.py
const LENS_CORTEX_BACK_MM: f32 = 0.40;
const LENS_CAPSULE_UM = vec3<f32>(14.0, 7.0, 4.0); // front, equator, back: tissue-map.json [M]
const NUCLEUS_SHELL_UM: f32 = 12.0; // compacted fibres, coarser than the 8-bit depth can place finer
const NUCLEUS_ZONE_EDGES = vec2<f32>(0.55, 0.85); // fetal, embryonic nucleus [M]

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
const CILIARY_PROCESS_UM: f32 = 450.0; // the processes' folds [M]
const CILIARY_FOLD_DEPTH: f32 = 0.05;
// The folded pars plicata: its first 2 mm behind the iris root [M], as arc along the globe wall
// (the root sits at about 7 mm on the cut face's arc); the pars plana behind it is smooth.
const CILIARY_PLICATA_END_MM = vec2<f32>(8.6, 9.4);

// Iris, front to back, as depth: anterior border layer, stroma, muscle, pigment epithelium [M].
const IRIS_LAYER_EDGES = vec3<f32>(0.05, 0.8, 0.9);
const IRIS_WEAVE_UM = vec2<f32>(120.0, 20.0); // collagen and vessels running radially
const IRIS_CRYPT_UM: f32 = 150.0; // the crypts' open gaps
const IRIS_SPHINCTER_DEPTH = vec2<f32>(0.6, 0.88);
const IRIS_SPHINCTER_REACH_MM: f32 = 0.85; // from the pupil margin [M]
const IRIS_REST_PUPIL_MM: f32 = 2.056; // tissue-map.json `rest_pupil_radius_mm`
const IRIS_SPHINCTER_TONE = vec3<f32>(1.45, 1.05, 0.95);
const IRIS_PIGMENT_TONE = vec3<f32>(0.22, 0.12, 0.08);
const IRIS_MUSCLE_CELL_UM: f32 = 20.0;

const UM_PER_MM: f32 = 1000.0;

// The share of the pixel's footprint past `edge`: a step box-filtered over `footprint`.
fn pastEdge(value: f32, edge: f32, footprint: f32) -> f32 {
  return clamp((value - edge) / max(footprint, 1e-6) + 0.5, 0.0, 1.0);
}

// 1 while a feature spans 3 pixels or more, 0 at 1 pixel.
fn resolved(featureSize: f32, footprint: f32) -> f32 {
  return clamp(0.5 * featureSize / max(footprint, 1e-9) - 0.5, 0.0, 1.0);
}

// Smooth lattice noise in -1..1, one cell per unit.
fn latticeNoise(point: vec2<f32>) -> f32 {
  let cell = floor(point);
  let inCell = point - cell;
  let ease = inCell * inCell * (3.0 - 2.0 * inCell);
  let low = mix(hash21Hq(cell), hash21Hq(cell + vec2<f32>(1.0, 0.0)), ease.x);
  let high = mix(hash21Hq(cell + vec2<f32>(0.0, 1.0)), hash21Hq(cell + vec2<f32>(1.0, 1.0)), ease.x);
  return 2.0 * mix(low, high, ease.y) - 1.0;
}

// Noise of cells `cellUm` (along, depth), faded by whichever axis aliases first.
fn fibreNoise(point: vec2<f32>, footprint: vec2<f32>, cellUm: vec2<f32>) -> f32 {
  let fade = min(resolved(cellUm.x, footprint.x), resolved(cellUm.y, footprint.y));
  if (fade <= 0.0) {
    return 0.0;
  }
  return fade * latticeNoise(point / cellUm);
}

fn corneaTone(umAt: vec2<f32>, umPx: vec2<f32>) -> f32 {
  var tone = 0.0;
  var start = 0.0;
  var epithelium = 0.0;
  var stroma = 0.0;
  for (var layer = 0u; layer < 5u; layer++) {
    let end = start + CORNEA_LAYER_UM[layer];
    let share = select(1.0, pastEdge(umAt.y, start, umPx.y), layer > 0u) - select(0.0, pastEdge(umAt.y, end, umPx.y), layer < 4u);
    tone += CORNEA_LAYER_TONE[layer] * share;
    epithelium = select(epithelium, share, layer == 0u);
    stroma = select(stroma, share, layer == 2u);
    start = end;
  }
  let lamellae = sin(TAU * umAt.y / STROMA_LAMELLA_UM) * resolved(0.5 * STROMA_LAMELLA_UM, umPx.y);
  let keratocytes = fibreNoise(umAt, umPx, KERATOCYTE_UM);
  let cells = fibreNoise(umAt, umPx, vec2<f32>(EPITHELIAL_CELL_UM));
  return tone + stroma * (0.03 * lamellae + 0.08 * keratocytes) + epithelium * 0.06 * cells;
}

fn scleraTone(umAt: vec2<f32>, umPx: vec2<f32>, thicknessUm: f32) -> vec3<f32> {
  // Ridged: the bright crest of each noise cell reads as one bundle's edge, not as a blotch.
  let weave = 1.5 * SCLERA_BUNDLE_UM.y * latticeNoise(umAt / SCLERA_WEAVE_UM);
  let fade = min(resolved(SCLERA_BUNDLE_UM.x, umPx.x), resolved(SCLERA_BUNDLE_UM.y, umPx.y));
  let ridge = 0.5 - abs(latticeNoise((umAt + vec2<f32>(0.0, weave)) / SCLERA_BUNDLE_UM));
  let lamellae = fibreNoise(umAt, umPx, SCLERA_LAMELLA_UM);
  let fusca = pastEdge(umAt.y, thicknessUm - LAMINA_FUSCA_UM, umPx.y);
  return (1.0 + 0.16 * fade * ridge + 0.04 * lamellae) * mix(vec3<f32>(1.0), LAMINA_FUSCA_TONE, fusca);
}

// Lumen cover of one vessel tier: the two nearest slots along the wall, each one ellipse (a
// vessel cut obliquely) jittered in place, size and depth inside the tier.
fn lumenCover(umAt: vec2<f32>, footprintUm: f32, tier: u32, startUm: f32, endUm: f32) -> f32 {
  let vessel = CHOROID_TIER_VESSEL_UM[tier];
  let first = floor(umAt.x / vessel.y - 0.5);
  var cover = 0.0;
  for (var slot = first; slot < first + 1.5; slot += 1.0) {
    let jitter = hash21Hq(vec2<f32>(slot, f32(tier)));
    let size = hash21Hq(vec2<f32>(slot, f32(tier) + 17.0));
    let radius = 0.5 * vessel.x * (0.6 + 0.4 * size);
    let room = max(0.5 * (endUm - startUm) - radius, 0.0);
    let centre = vec2<f32>((slot + 0.5 + 0.5 * (jitter - 0.5)) * vessel.y, 0.5 * (startUm + endUm) + room * (2.0 * fract(jitter * 7.31) - 1.0));
    let stretched = (umAt - centre) / vec2<f32>(radius * (1.0 + 2.5 * fract(size * 5.17)), radius);
    cover = max(cover, clamp(0.5 - (length(stretched) - 1.0) * radius / footprintUm, 0.0, 1.0));
  }
  return mix(CHOROID_LUMEN_SHARE, cover, resolved(vessel.x, footprintUm));
}

fn choroidTone(umAt: vec2<f32>, umPx: vec2<f32>) -> vec3<f32> {
  let footprintUm = max(max(umPx.x, umPx.y), 1e-6);
  // Only the tier this depth is in has vessels here; each lumen stays inside its tier.
  var tier = 3u;
  for (var edge = 3u; edge > 0u; edge--) {
    tier = select(tier, edge - 1u, umAt.y < CHOROID_TIER_EDGES_UM[edge]);
  }
  var blood = 0.0;
  if (tier < 3u && umAt.y >= CHOROID_TIER_EDGES_UM[0]) {
    blood = lumenCover(umAt, footprintUm, tier, CHOROID_TIER_EDGES_UM[tier], CHOROID_TIER_EDGES_UM[tier + 1u]);
  }
  let suprachoroid = 1.0 - pastEdge(umAt.y, CHOROID_TIER_EDGES_UM[0], umPx.y);
  let bruch = pastEdge(umAt.y, CHOROID_TIER_EDGES_UM[3], umPx.y) - pastEdge(umAt.y, CHOROID_TIER_EDGES_UM[4], umPx.y);
  let stroma = mix(CHOROID_STROMA_TONE, 0.8 * CHOROID_STROMA_TONE, suprachoroid);
  return mix(mix(stroma, CHOROID_BLOOD_TONE, blood), CHOROID_BRUCH_TONE, bruch);
}

// The retina's bands by depth. OCT seam: near the fovea the OCTA-500 volume is to replace this
// table (its proportions change there); until then one table holds everywhere.
fn retinaTone(umAt: vec2<f32>, umPx: vec2<f32>) -> vec3<f32> {
  var tone = vec3<f32>(0.0);
  var start = 0.0;
  var nucleusUm = 0.0;
  var nuclear = 0.0;
  var segments = 0.0;
  var fibres = 0.0;
  for (var layer = 0u; layer < 8u; layer++) {
    let end = start + RETINA_LAYER_UM[layer];
    let share = select(1.0, pastEdge(umAt.y, start, umPx.y), layer > 0u) - select(0.0, pastEdge(umAt.y, end, umPx.y), layer < 7u);
    tone += RETINA_LAYER_TONE[layer] * share;
    nuclear += select(0.0, share, RETINA_NUCLEUS_UM[layer] > 0.0);
    nucleusUm = select(nucleusUm, RETINA_NUCLEUS_UM[layer], umAt.y >= start && RETINA_NUCLEUS_UM[layer] > 0.0);
    segments = select(segments, share, layer == 1u);
    fibres = select(fibres, share, layer == 7u);
    start = end;
  }
  let nuclei = fibreNoise(umAt, umPx, vec2<f32>(max(nucleusUm, 1.0)));
  let striation = sin(TAU * umAt.x / PHOTORECEPTOR_UM) * resolved(0.5 * PHOTORECEPTOR_UM, umPx.x);
  let axons = fibreNoise(umAt, umPx, NERVE_FIBRE_UM);
  return tone * (1.0 + 0.12 * nuclear * nuclei + 0.06 * segments * striation + 0.06 * fibres * axons);
}

fn lensCortexTone(coords: TissueCoords, umPx: vec2<f32>, alongUm: f32) -> f32 {
  // The cortex is thicker in front than behind; its capsule thins from front to back.
  let front = 0.5 + 0.5 * cos(coords.polarRad);
  let depthUm = coords.depth * mix(LENS_CORTEX_BACK_MM, LENS_CORTEX_FRONT_MM, front) * UM_PER_MM;
  let depthPxUm = coords.depthPx * mix(LENS_CORTEX_BACK_MM, LENS_CORTEX_FRONT_MM, front) * UM_PER_MM;
  let toEquator = coords.polarRad / (0.25 * TAU);
  let capsuleUm = select(mix(LENS_CAPSULE_UM.y, LENS_CAPSULE_UM.z, toEquator - 1.0), mix(LENS_CAPSULE_UM.x, LENS_CAPSULE_UM.y, toEquator), toEquator < 1.0);
  let capsule = 1.0 - pastEdge(depthUm, capsuleUm, depthPxUm);
  let fibres = sin(TAU * depthUm / LENS_FIBRE_UM) * resolved(0.5 * LENS_FIBRE_UM, depthPxUm);
  let zoneWander = 0.3 * latticeNoise(vec2<f32>(alongUm, depthUm) / vec2<f32>(800.0, 200.0));
  let zones = sin(TAU * (depthUm / LENS_ZONE_UM + zoneWander)) * resolved(0.5 * LENS_ZONE_UM, depthPxUm);
  return mix(1.0 + 0.035 * fibres + 0.045 * zones, 1.22, capsule);
}

fn lensNucleusTone(umAt: vec2<f32>, umPx: vec2<f32>, depth: f32, depthPx: f32) -> f32 {
  let shells = sin(TAU * umAt.y / NUCLEUS_SHELL_UM) * resolved(0.5 * NUCLEUS_SHELL_UM, umPx.y);
  let fetal = pastEdge(depth, NUCLEUS_ZONE_EDGES.x, depthPx);
  let embryonic = pastEdge(depth, NUCLEUS_ZONE_EDGES.y, depthPx);
  return (1.0 + 0.03 * shells) * (1.0 - 0.06 * fetal - 0.06 * embryonic);
}

fn ciliaryTone(coords: TissueCoords, umAt: vec2<f32>, umPx: vec2<f32>) -> vec3<f32> {
  // The processes fold the inner face: its two epithelial edges ride a wave along the wall.
  let plicata = 1.0 - smoothstep(CILIARY_PLICATA_END_MM.x, CILIARY_PLICATA_END_MM.y, coords.alongMm);
  let wander = 0.35 * latticeNoise(vec2<f32>(umAt.x / CILIARY_PROCESS_UM, 0.0));
  let fold = plicata * CILIARY_FOLD_DEPTH * sin(TAU * (umAt.x / CILIARY_PROCESS_UM + wander)) * resolved(CILIARY_PROCESS_UM, umPx.x);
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
  let fibres = fibreNoise(umAt, umPx, CILIARY_FIBRE_UM);
  let bundles = fibreNoise(umAt, umPx, vec2<f32>(CILIARY_BUNDLE_UM));
  return tone * (1.0 + 0.14 * longitudinal * fibres + 0.14 * circular * bundles);
}

fn irisTone(coords: TissueCoords, umAt: vec2<f32>, umPx: vec2<f32>) -> vec3<f32> {
  let border = 1.0 - pastEdge(coords.depth, IRIS_LAYER_EDGES.x, coords.depthPx);
  let pigment = pastEdge(coords.depth, IRIS_LAYER_EDGES.z, coords.depthPx);
  let muscle = pastEdge(coords.depth, IRIS_LAYER_EDGES.y, coords.depthPx) - pigment;
  let weave = fibreNoise(umAt, umPx, IRIS_WEAVE_UM);
  // Sparse dark gaps rather than a symmetric mottle: only the noise's top fifth opens a crypt.
  let crypts = -smoothstep(0.35, 0.65, fibreNoise(umAt, umPx, vec2<f32>(IRIS_CRYPT_UM)));
  let nearMargin = 1.0 - smoothstep(IRIS_SPHINCTER_REACH_MM - 0.15, IRIS_SPHINCTER_REACH_MM + 0.15, coords.axisMm - IRIS_REST_PUPIL_MM);
  let sphincter = nearMargin * (pastEdge(coords.depth, IRIS_SPHINCTER_DEPTH.x, coords.depthPx) - pastEdge(coords.depth, IRIS_SPHINCTER_DEPTH.y, coords.depthPx));
  let cells = fibreNoise(umAt, umPx, vec2<f32>(IRIS_MUSCLE_CELL_UM));
  let stroma = (1.0 + 0.14 * weave + 0.35 * crypts) * (1.0 - 0.18 * border) * (1.0 - 0.25 * muscle);
  let withSphincter = mix(vec3<f32>(stroma), IRIS_SPHINCTER_TONE * (1.0 + 0.1 * cells), sphincter);
  return mix(withSphincter, IRIS_PIGMENT_TONE, pigment);
}

// The tissue's albedo at a point of its cut face: `base` (its flat look) with its structure.
fn tissueAlbedo(tissue: u32, base: vec3<f32>, coords: TissueCoords) -> vec3<f32> {
  let thicknessUm = NOMINAL_THICKNESS_MM[min(tissue, 12u)] * UM_PER_MM;
  let umAt = vec2<f32>(coords.alongMm * UM_PER_MM, coords.depth * thicknessUm);
  let umPx = vec2<f32>(coords.alongPx * UM_PER_MM, coords.depthPx * thicknessUm);
  switch (tissue) {
    case 1u: { return base * corneaTone(umAt, umPx); }
    case 2u: { return base * scleraTone(umAt, umPx, thicknessUm); }
    case 3u: { return base * choroidTone(umAt, umPx); }
    case 4u: { return base * retinaTone(umAt, umPx); }
    case 5u: { return base * ciliaryTone(coords, umAt, umPx); }
    case 6u: { return base * irisTone(coords, umAt, umPx); }
    case 7u: { return base * lensCortexTone(coords, umPx, umAt.x); }
    case 8u: { return base * lensNucleusTone(umAt, umPx, coords.depth, coords.depthPx); }
    default: { return base; }
  }
}
