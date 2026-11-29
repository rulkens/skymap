/**
 * The Blender reference (packages/eye-bench/scripts/blender/) repeats the browser's numbers by
 * hand: the pupil remap its geometry nodes solve, the optics and map encodings its materials use,
 * the bench camera a link sets. A drift in any of them still renders a plausible eye, only no
 * longer the browser's, which is the one thing the reference is for. The shaders also repeat what
 * the Blender model was built from (the de98 fit, the ciliary mesh's process count).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import {
  BENCH_DIST_MAX_MM,
  BENCH_DIST_MIN_MM,
  BENCH_FOV_Y_DEG,
  BENCH_PAN_LIMIT_MM,
  BENCH_PITCH_LIMIT_DEG,
  EYE_CENTRE_MM,
} from '../../../../packages/eye-bench/src/data/eyeBench.constants';
import benchPlacement from '../../../../packages/eye-bench/src/camera/data/benchPlacement.json';
import { siteFrameOf } from '../../../../packages/eye-bench/src/camera/utils/siteFrameOf';
import { defaultParamValues } from '../../../../packages/eye-bench/src/params/utils/defaultParamValues';
import { siteEyeFrame } from '../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { IRIS_COLLARETTE_OUTER_MM } from '../../../../src/layers/eye/globe/data/irisCollaretteOuterMm.constant';
import { IRIS_PHOTO_SPAN_MM } from '../../../../src/layers/eye/globe/data/irisPhotoSpanMm.constant';
import { IRIS_MARGIN_FIT_MM } from '../../../../src/layers/eye/globe/data/pupilFit.constants';
import { PUPIL_RADIUS_MAX_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusMaxMm.constant';
import { PUPIL_RADIUS_MIN_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const REFERENCE = read('packages/eye-bench/scripts/blender/eye_reference.py');
const LINK = read('packages/eye-bench/scripts/blender/apply_bench_link.py');
const SHADERS = 'src/services/gpu/shaders/eye/';
const OPTICS = read(`${SHADERS}optics.wesl`);
const CORNEA = read(`${SHADERS}corneaFragment.wesl`);
const IRIS = read(`${SHADERS}iris.wesl`);
const SCLERA = read(`${SHADERS}sclera.wesl`);
const LIGHT = read(`${SHADERS}light.wesl`);

/** The numbers of a Python `NAME = value` line (a number or a tuple of them). */
const python = (source: string, name: string): number[] => {
  const captured = new RegExp(`^${name} = \\(?([-0-9., ]+?)\\)?(?:  #.*)?$`, 'm').exec(source)?.[1];
  if (captured === undefined) throw new Error(`no Python constant ${name}`);
  return captured.split(',').map(Number);
};

/** The numbers of a WESL `const NAME: f32 = x;` (or `override`), `const NAME = vecN<f32>(…);` or `radians(deg)` (in degrees). */
const wesl = (source: string, name: string): number[] => {
  const captured = new RegExp(
    `(?:const|override) ${name}(?:: f32)? = (?:vec[234]<f32>\\(|radians\\()?([-0-9., ]+)\\)?;`,
  ).exec(source)?.[1];
  if (captured === undefined) throw new Error(`no WESL constant ${name}`);
  return captured.split(',').map(Number);
};

/** The numbers of a TS `const NAME = x;` or `const NAME = [x, y] as const;`. */
const ts = (source: string, name: string): number[] => {
  const captured = new RegExp(`const ${name} = \\[?([-0-9., ]+?)\\]?(?: as const)?;`).exec(
    source,
  )?.[1];
  if (captured === undefined) throw new Error(`no TS constant ${name}`);
  return captured.split(',').map(Number);
};

/**
 * The Blender materials that mirror a browser shader: each source and the constants the Python
 * repeats from it, as [python, browser] where the two names differ.
 */
const MATERIAL_TWINS: ReadonlyArray<
  readonly [string, ReadonlyArray<string | readonly [string, string]>]
> = [
  [`${SHADERS}tissue.wesl`, ['FILM_ROUGHNESS']],
  [
    `${SHADERS}iris.wesl`,
    [
      'IRIS_RELIEF_SHADING',
      'PUPIL_EDGE_COLUMNS',
      'PUPIL_EDGE_LUMINANCE_MEAN',
      'PUPIL_EDGE_LUMINANCE_SPAN',
    ],
  ],
  [`${SHADERS}light.wesl`, ['LUMINANCE_WEIGHTS']],
  [`${SHADERS}optics.wesl`, ['ROLL_JOIN_SIN', 'PUPIL_EDGE_REACH_MM']],
  [`${SHADERS}lensBody.wesl`, ['LENS_ABSORPTION_PER_MM']],
  [
    `${SHADERS}irisBackFragment.wesl`,
    [
      'PIGMENT_EPITHELIUM_ALBEDO',
      'STRUCTURAL_FOLDS',
      'STRUCTURAL_HEIGHT_MM',
      'STRUCTURAL_SPREAD',
      'STRUCTURAL_START_MM',
      'WANDER',
      'WANDER_CELLS',
      'WANDER_CELL_MM',
      'CONTRACTION_FOLDS',
      'CONTRACTION_HEIGHT_MM',
      'CONTRACTION_END_MM',
      'FURROW_PITCH_MM',
      'FURROW_DEPTH_MM',
      'FURROW_SPAN_MM',
      'CREST_LIFT',
      'PIGMENT_ROUGHNESS',
    ],
  ],
  [
    `${SHADERS}muscleFragment.wesl`,
    [
      'BELLY_ALBEDO',
      'PERIMYSIUM_ALBEDO',
      'TENDON_ALBEDO',
      'FASCICLE_SHADE_SPREAD',
      'FASCICLES_ROUND',
      'BUNDLES_ROUND',
      'TENDON_FIBRES_ROUND',
      'FASCICLE_SHADE_MM',
      'WEAVE_MM',
      'WEAVE_FASCICLES',
      'WEAVE_ROUND',
      'WIDTH_JITTER',
      'JITTER_ROUND',
      'FASCICLE_RELIEF_MM',
      'BUNDLE_RELIEF_MM',
      'TENDON_RELIEF_MM',
      'JUNCTION_BLEND_MM',
      'SHARE_NOISE_MM',
      'SHARE_NOISE_SPAN',
      'BELLY_LOBE_RAD',
      'BELLY_F0',
      'BELLY_ANISOTROPY',
      'TENDON_SURFACE',
      'BELLY_DIFFUSION_R_MM',
      'BELLY_DIFFUSION_GB_MM',
      'RIDGE_DEPTH',
      'RIDGE_SKEW',
      'STRIA_COUNT_SPREAD',
      'BUNDLE_STRENGTH_MIN',
      'FASCICLE_RUN_MM',
      'STRIA_RUN_MM',
      'RUN_SHARE_MIN',
      'SHADE_MEET',
      'FILM_RELIEF_SHARE',
      'SHEATH_WAVE_MM',
      'SHEATH_WAVE_RELIEF_MM',
      'GROOVE_OCCLUSION',
      'VEIL_ALBEDO',
      'VEIL_DEPTH_MIN',
      'VEIL_DEPTH_MAX',
      'BUNDLE_OCCLUSION',
      'BUNDLE_DEPTH',
      'BUNDLE_SHADE_SPREAD',
      'BUNDLE_SHADE_MM',
      'NO_PERIOD',
      'DETAIL_TILE_MM',
      'DETAIL_STRETCH',
      'BELLY_ROUND_MM',
      'FIBRE_TILT',
      'CRINKLE_TILT',
      'FINE_OCCLUSION',
      'FIBRE_STRENGTH',
      'GLINT_SHARPNESS',
      'WRINKLE_STRENGTH',
      'FOLD_STRENGTH',
      'MAIN_STRENGTH',
      'CROSS_STRENGTH',
      'CRINKLE_STRENGTH',
      'WRINKLE_SCALE_MM',
      'CREASE_OCCLUSION',
      'FOLD_OCTAVE',
      'CROSS_OCTAVE',
      'CROSS_LEAN',
      'WRINKLE_RELIEF_MM',
      'WRINKLE_ELONGATION',
      'WRINKLE_WANDER',
      'WRINKLE_SHOWN',
      'WRINKLE_WARP_SPACINGS',
      'FORK_OCTAVE',
      'FORK_WEIGHT',
      'ZERO_LINE_CELLS',
      'CREASE_WIDTH',
      'CREST_WIDTH',
      'CREST_SHARE',
      'GRADIENT_FLOOR',
      'WRINKLE_BUNCH',
      'BUNCH_SHIFT',
      'FIBRE_DISTORTION',
      'FIBRE_PUSH',
      'FIBRE_KINK',
      'DETAIL_SHIFT',
      'DETAIL_SHIFT_MM',
      'TISSUE_GLOSS',
      'FILM_AMOUNT',
      'FILM_LOBE_RAD',
      'FILM_THICKNESS',
      'FILM_F0',
      'WRINKLE_FILL',
    ],
  ],
  [
    'src/layers/eye/globe/utils/mesh/tendonMelt.ts',
    [
      'FUSION_MM',
      'EDGE_TENDON_MM',
      'SIDE_FROM',
      'GAP_MM',
      'GAP_BIN_MM',
      'COLUMNS',
      'REACH_MM',
      'LIFT_MM',
      'LIFT_RISE_MM',
      'UNDERSIDE_FACING',
      'UNDERSIDE_HASTE',
    ],
  ],
  ['src/layers/eye/globe/utils/mesh/muscleFibreFrames.ts', ['CENTRELINE_BINS']],
  ['src/layers/eye/globe/data/eyeEndFadeMm.constant.ts', [['END_FADE_MM', 'EYE_END_FADE_MM']]],
  [
    `${SHADERS}pulleyFragment.wesl`,
    [
      'PULLEY_ALBEDO',
      'PULLEY_SURFACE',
      'STREAK_ACROSS_MM',
      'STREAK_ALONG_MM',
      'STREAK_AXIS',
      'STREAK_SIDE',
      'STREAK_RELIEF_MM',
      'NO_PERIOD',
    ],
  ],
  [
    `${SHADERS}nerveCutFragment.wesl`,
    [
      ['NERVE_FASCICLE_ALBEDO', 'FASCICLE_ALBEDO'],
      ['NERVE_SEPTUM_ALBEDO', 'SEPTUM_ALBEDO'],
      ['NERVE_FASCICLE_MM', 'FASCICLE_MM'],
      ['NERVE_SEPTUM_MM', 'SEPTUM_MM'],
      ['NERVE_FASCICLE_RELIEF_MM', 'FASCICLE_RELIEF_MM'],
      'NERVE_CUT_SURFACE',
    ],
  ],
  [
    `${SHADERS}ciliaryFragment.wesl`,
    [
      'HEAD_HEIGHT_MM',
      'PLICATA_MM',
      'CREST_ALBEDO',
      'FLANK_ALBEDO',
      'VALLEY_ALBEDO',
      'PLANA_ALBEDO',
      'ORA_BAND_MM',
      'STRIA_WIDTH_MM',
      'STRIA_DARKENING',
      'STRIA_WANDER',
      'BLOTCH_CELL_MM',
      'PALLOR',
      'PROCESS_TONE',
      'LOBE_CELL_MM',
      'LOBE_HEIGHT_MM',
      'BEAD_CONTRAST',
      'VALLEY_LIGHT',
      'WET_F0',
      'ROUGHNESS',
      'VITREOUS_BASE_MM',
    ].map((name) => [`CILIARY_${name}`, name] as const),
  ],
  [`${SHADERS}tissueStructure.wesl`, ['CILIARY_PROCESS_COUNT']],
  [`${SHADERS}oraSerrata.wesl`, ['ORA_ALBEDO']],
];

it('the shaders trace the cornea back as the de98 fit measured it', () => {
  const back = JSON.parse(read('packages/eye-bench/scripts/blender/fit_de98.json')).cornea_back;
  expect(wesl(OPTICS, 'CORNEA_BACK_RADIUS')[0]).toBeCloseTo(back.R, 4);
  expect(wesl(OPTICS, 'CORNEA_BACK_CONIC')[0]).toBeCloseTo(back.Q, 4);
  expect(wesl(OPTICS, 'CORNEA_BACK_APEX_Z')[0]).toBeCloseTo(back.apex_offset_mm[2], 3);
});

it('the shaders fold the ciliary body into as many processes as its mesh has', () => {
  const generator = read('packages/eye-bench/scripts/blender/ciliary_body.py');
  expect(python(generator, 'PROCESS_COUNT')).toEqual(
    wesl(read(`${SHADERS}tissueStructure.wesl`), 'CILIARY_PROCESS_COUNT'),
  );
});

it.each(MATERIAL_TWINS)('the Blender material twin of %s repeats its numbers', (path, names) => {
  const source = read(path);
  const browser = path.endsWith('.ts') ? ts : wesl;
  for (const entry of names) {
    const [pythonName, browserName] = typeof entry === 'string' ? [entry, entry] : entry;
    expect(python(REFERENCE, pythonName), pythonName).toEqual(browser(source, browserName));
  }
});

it('the dilation node group solves the pupil remap the TS layer builds', () => {
  expect(python(REFERENCE, 'PUPIL_RADIUS_REST_MM')).toEqual([PUPIL_RADIUS_REST_MM]);
  expect(python(REFERENCE, 'PUPIL_RADIUS_MIN_MM')).toEqual([PUPIL_RADIUS_MIN_MM]);
  expect(python(REFERENCE, 'PUPIL_RADIUS_MAX_MM')).toEqual([PUPIL_RADIUS_MAX_MM]);
  expect(python(REFERENCE, 'IRIS_COLLARETTE_OUTER_MM')).toEqual([IRIS_COLLARETTE_OUTER_MM]);
  expect(python(REFERENCE, 'IRIS_PHOTO_SPAN_MM')).toEqual([
    IRIS_PHOTO_SPAN_MM.inner,
    IRIS_PHOTO_SPAN_MM.outer,
  ]);
  expect(python(REFERENCE, 'IRIS_MARGIN_FIT_MM')).toEqual([IRIS_MARGIN_FIT_MM]);
  for (const name of ['ROLL_JOIN_COS', 'ROLL_BLEND_TUBES']) {
    expect(python(REFERENCE, name)).toEqual(wesl(OPTICS, name));
  }
});

it('the materials use the shaders’ indices, map encodings and sclera scattering', () => {
  for (const name of ['CORNEA_INDEX', 'AQUEOUS_INDEX', 'TEAR_INDEX', 'LENS_INDEX']) {
    expect(python(REFERENCE, name)).toEqual(wesl(OPTICS, name));
  }
  for (const name of ['IRIS_RELIEF_RANGE_MM', 'IRIS_RELIEF_ZERO']) {
    expect(python(REFERENCE, name)).toEqual(wesl(IRIS, name));
  }
  for (const name of ['LIMBUS_INNER_MM', 'LIMBUS_OUTER_MM']) {
    expect(python(REFERENCE, name)).toEqual(wesl(CORNEA, name));
  }
  for (const name of [
    'SCLERA_RELIEF_RANGE_MM',
    'SCLERA_RELIEF_PER_BLOOD',
    'SCLERA_VESSEL_ABSORPTION',
    'MEMBRANE_MM',
    'TOP_VESSELS_DEPTH_MM',
  ]) {
    expect(python(REFERENCE, name)).toEqual(wesl(SCLERA, name));
  }
  const parallaxFade =
    /const PARALLAX_FADE_RAD = vec2<f32>\(radians\(([0-9.]+)\), radians\(([0-9.]+)\)\);/.exec(
      SCLERA,
    );
  expect(python(REFERENCE, 'PARALLAX_FADE_DEG')).toEqual(parallaxFade?.slice(1).map(Number));
  for (const name of ['EYE_CENTRE_MM', 'SCLERA_REDUCED_SCATTERING', 'SCLERA_ABSORPTION']) {
    expect(python(REFERENCE, name)).toEqual(wesl(LIGHT, name));
  }
});

it('a bench link frames the Blender camera as the bench frames its own', () => {
  expect(python(REFERENCE, 'EYE_CENTRE_MM')).toEqual([...EYE_CENTRE_MM]);
  expect(python(LINK, 'BENCH_FOV_Y_DEG')).toEqual([BENCH_FOV_Y_DEG]);
  expect(python(LINK, 'BENCH_DIST_MIN_MM')).toEqual([BENCH_DIST_MIN_MM]);
  expect(python(LINK, 'BENCH_DIST_MAX_MM')).toEqual([BENCH_DIST_MAX_MM]);
  expect(python(LINK, 'BENCH_PITCH_LIMIT_DEG')).toEqual([BENCH_PITCH_LIMIT_DEG]);
  expect(python(LINK, 'BENCH_PAN_LIMIT_MM')).toEqual([BENCH_PAN_LIMIT_MM]);
  // The site arm's link: the fovea row's point and ground frame, and the rows' defaults.
  const fovea = siteFrameOf('fovea');
  const pointMm = fovea.pointRootM.map((m, i) => m * 1000 + EYE_CENTRE_MM[i]!);
  // The script reads the pivot's eye point from the placement file the cell pipeline writes.
  expect(LINK).toContain("['foveaPointMm']");
  benchPlacement.foveaPointMm.forEach((mm, i) => expect(mm).toBeCloseTo(pointMm[i]!, 9));
  const { localUp, north, east } = siteEyeFrame(fovea.upRoot);
  for (const [name, axis] of [
    ['FOVEA_UP', localUp],
    ['FOVEA_NORTH', north],
    ['FOVEA_EAST', east],
  ] as const) {
    python(LINK, name).forEach((value, i) => expect(value, name).toBeCloseTo(axis[i]!, 12));
  }
  const defaults = defaultParamValues();
  for (const [key, id] of [
    ['heading', 'headingDeg'],
    ['elev', 'elevationDeg'],
    ['range', 'rangeMm'],
  ] as const) {
    expect(Number(new RegExp(`${key}=([-0-9.]+)`).exec(LINK)?.[1]), key).toBe(defaults[id]);
  }
});
