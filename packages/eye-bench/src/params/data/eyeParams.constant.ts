import { PUPIL_RADIUS_MAX_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusMaxMm.constant';
import { PUPIL_RADIUS_MIN_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';
import { EYE_SUB_LAYERS } from '../../../../../src/layers/eye/globe/data/eyeSubLayers.constant';
import type { EyeParam } from '../../../@types/params/EyeParam';
import {
  ANALYTIC_LIGHT,
  BENCH_DIST_MAX_MM,
  BENCH_DIST_MIN_MM,
  BENCH_PAN_LIMIT_MM,
  BENCH_PITCH_LIMIT_DEG,
} from '../../data/eyeBench.constants';

const TARGET = { kind: 'value', default: 0, unit: 'mm', decimals: 2 } as const;
// Poly Haven's CC0 terms ask for a visible credit wherever their HDRIs show.
const POLY_HAVEN = 'HDRIs: Poly Haven (CC0)';
const PASS = { section: 'Passes', kind: 'value', default: null, min: 0, decimals: 2 } as const;

/**
 * EYE_PARAMS — the bench's parameter table. One row makes a control or a readout in the panel, a
 * link key, a default and a store entry: the panel (`ParamPanel`), the link (`parseParamsUrl`,
 * `paramsSearch`) and the store (`paramsSlice`) are all generated from it, as the MCPM workbench's
 * and the app's debug sections are from their field tables. A renderer-side knob is one row here
 * plus the renderer reading its id from `params.values`.
 */
export const EYE_PARAMS = [
  {
    id: 'pupilRadiusMm',
    label: 'Pupil',
    section: 'Eye',
    kind: 'slider',
    min: PUPIL_RADIUS_MIN_MM,
    max: PUPIL_RADIUS_MAX_MM,
    step: 0.01,
    default: PUPIL_RADIUS_REST_MM,
    unit: 'mm',
    decimals: 2,
    urlKey: 'pupil',
    title: 'Pupil radius at the iris; the model and the iris photo sit at about 2 mm.',
  },
  {
    id: 'labels',
    label: 'Labels',
    section: 'Eye',
    kind: 'toggle',
    default: false,
    urlKey: 'labels',
    title: 'Names the parts of the eye, with a leader line to each.',
  },
  // One toggle per sub-layer the renderer draws, keyed by its id (`subLayerFlagsOf`).
  ...EYE_SUB_LAYERS.map((row) => ({
    id: row.id,
    label: row.label,
    section: 'Model' as const,
    kind: 'toggle' as const,
    default: row.default,
    urlKey: row.urlKey,
  })),
  {
    id: 'environment',
    label: 'Light',
    section: 'Lighting',
    kind: 'choice',
    options: [
      { value: ANALYTIC_LIGHT, label: 'Analytic windows' },
      { value: 'studio_small_09', label: 'Studio softboxes', credit: POLY_HAVEN },
      { value: 'lebombo', label: 'Window room', credit: POLY_HAVEN },
      { value: 'kloofendal_overcast', label: 'Overcast outdoors', credit: POLY_HAVEN },
      { value: 'noon_grass', label: 'Clear sun', credit: POLY_HAVEN },
      { value: 'cobblestone_street_night', label: 'Night street lamps', credit: POLY_HAVEN },
    ],
    default: 'lebombo',
    urlKey: 'env',
    title: 'Two analytic windows, or an HDR photo of a real place around the eye.',
  },
  {
    id: 'envRotationDeg',
    label: 'Rotation',
    section: 'Lighting',
    kind: 'slider',
    min: 0,
    max: 360,
    step: 0.1,
    default: 0,
    unit: '°',
    decimals: 0,
    urlKey: 'envrot',
    title: 'Turns the environment about the eye’s vertical axis; the windows do not turn.',
  },
  {
    id: 'yawDeg',
    label: 'Yaw',
    kind: 'value',
    min: -180,
    max: 180,
    default: 0,
    unit: '°',
    decimals: 1,
    wraps: true,
    urlKey: 'yaw',
  },
  {
    id: 'pitchDeg',
    label: 'Pitch',
    kind: 'value',
    min: -BENCH_PITCH_LIMIT_DEG,
    max: BENCH_PITCH_LIMIT_DEG,
    default: 0,
    unit: '°',
    decimals: 1,
    urlKey: 'pitch',
  },
  {
    id: 'distMm',
    label: 'Distance',
    kind: 'value',
    min: BENCH_DIST_MIN_MM,
    max: BENCH_DIST_MAX_MM,
    default: 60,
    unit: 'mm',
    decimals: 2,
    urlKey: 'dist',
  },
  {
    ...TARGET,
    id: 'targetXMm',
    label: 'Target x',
    min: -BENCH_PAN_LIMIT_MM,
    max: BENCH_PAN_LIMIT_MM,
    urlKey: 'tx',
  },
  {
    ...TARGET,
    id: 'targetYMm',
    label: 'Target y',
    min: -BENCH_PAN_LIMIT_MM,
    max: BENCH_PAN_LIMIT_MM,
    urlKey: 'ty',
  },
  {
    ...TARGET,
    id: 'targetZMm',
    label: 'Target z',
    min: -BENCH_PAN_LIMIT_MM,
    max: BENCH_PAN_LIMIT_MM,
    urlKey: 'tz',
  },
  {
    id: 'resetCamera',
    label: 'Reset camera',
    section: 'Camera',
    kind: 'action',
    action: 'resetCamera',
  },
  {
    ...PASS,
    id: 'eyePassMs',
    label: 'Eye pass',
    max: 1000,
    unit: 'ms',
    title: 'GPU time of the scene pass, averaged over the last 60 timed frames.',
  },
  {
    ...PASS,
    id: 'eyePassNowMs',
    label: 'Eye pass now',
    max: 1000,
    unit: 'ms',
    title: 'The last timed frame alone.',
  },
  {
    ...PASS,
    id: 'presentPassMs',
    label: 'Present pass',
    max: 1000,
    unit: 'ms',
    title: 'GPU time of the tone-map copy and the labels, averaged.',
  },
  {
    ...PASS,
    id: 'frameMs',
    label: 'Frame',
    max: 1000,
    unit: 'ms',
    decimals: 1,
    title: 'Time between frames, smoothed.',
  },
  { ...PASS, id: 'fps', label: 'Frame rate', max: 1000, unit: 'fps', decimals: 0 },
  { ...PASS, id: 'renderWidthPx', label: 'Render width', max: 16384, unit: 'px', decimals: 0 },
  { ...PASS, id: 'renderHeightPx', label: 'Render height', max: 16384, unit: 'px', decimals: 0 },
  {
    id: 'ui',
    label: 'Panel',
    kind: 'toggle',
    default: true,
    urlKey: 'ui',
    title: 'ui=0 hides the panel for shots of the eye alone.',
  },
] as const satisfies readonly EyeParam[];
