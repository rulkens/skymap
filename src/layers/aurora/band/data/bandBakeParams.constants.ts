import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { BandBakeParams } from '../@types/BandBakeParams';

/** The shipped band pattern. Values settled in the debug panel are copied back here. */
export const BAND_BAKE_DEFAULTS: BandBakeParams = {
  seed: 20261204,
  lines: 5,
  slant: 1,
  vortexSpacingKm: 1160,
  vortexSizeKm: 136,
  vortexSpeed: 0.35,
  shearSpeed: 0.06,
  stepsPerStage: 6,
  fluidSteps: 12,
  fluidShear: 0.5,
  fluidPerturbation: 0.15,
  widthMinKm: 8,
  widthMaxKm: 56,
  widthLengthKm: 300,
};

// Tuning knobs (these rows and the two lists below): delete when the look settles.
/** The debug panel's rows. Every range stays inside what the bake survives: lines keep within
 *  the band, a vortex spans at least a few cells, and the solver's steps stay under a cell. */
export const BAND_BAKE_RANGES: readonly SliderField<keyof BandBakeParams>[] = [
  {
    key: 'seed',
    label: 'Seed',
    min: 20261200,
    max: 20261299,
    step: 1,
    format: (v) => String(v),
    title: 'Redraws every random choice: wiggles, bright stretches, where the vortices sit',
  },
  {
    key: 'lines',
    label: 'Lines',
    min: 1,
    max: 5,
    step: 1,
    format: (v) => String(v),
    title: 'Curtain lines per tile: main sheet, long arc, second sheet, branch, short arc',
  },
  {
    key: 'slant',
    label: 'Slant',
    min: 0.3,
    max: 1.3,
    step: 0.05,
    format: (v) => `${v.toFixed(2)}×`,
    title: 'Scales how far each line starts and ends from the middle of the band',
  },
  {
    key: 'vortexSpacingKm',
    label: 'Vortex gap',
    min: 480,
    max: 2400,
    step: 40,
    format: (v) => `${v} km`,
    title: 'Typical distance between vortices along a folding line; fewer vortices when larger',
  },
  {
    key: 'vortexSizeKm',
    label: 'Vortex size',
    min: 40,
    max: 240,
    step: 8,
    format: (v) => `${v} km`,
    title: 'Typical vortex core radius; a fold comes out a few of these across',
  },
  {
    key: 'vortexSpeed',
    label: 'Vortex speed',
    min: 0,
    max: 0.7,
    step: 0.01,
    format: (v) => v.toFixed(2),
    title: 'Typical fastest swirl, cells per solver step; 0 leaves every line unfolded',
  },
  {
    key: 'shearSpeed',
    label: 'Shear',
    min: 0,
    max: 0.3,
    step: 0.01,
    format: (v) => v.toFixed(2),
    title: 'Smooth shear along the band under the vortices, cells per solver step',
  },
  {
    key: 'stepsPerStage',
    label: 'Flow steps',
    min: 1,
    max: 12,
    step: 1,
    format: (v) => String(v),
    title: 'Solver steps between two of the 16 stages; the bake takes longer with more',
  },
];

/** The debug panel's "Fine fluid" rows: the second, finer solve that rolls every curtain's sheet
 *  up and stirs its dye. The shear stays under a cell a step, where the solver is still sound. */
export const BAND_FLUID_RANGES: readonly SliderField<keyof BandBakeParams>[] = [
  {
    key: 'fluidSteps',
    label: 'Sim steps',
    min: 1,
    max: 24,
    step: 1,
    format: (v) => String(v),
    title: 'Fine fluid steps between two of the 16 stages. The bake takes longer with more',
  },
  {
    key: 'fluidShear',
    label: 'Sheet shear',
    min: 0,
    max: 0.9,
    step: 0.02,
    format: (v) => v.toFixed(2),
    title:
      'How fast the two sides of a curtain’s sheet slide past each other at the start (half the jump, 4 km cells per step): what rolls it up',
  },
  {
    key: 'fluidPerturbation',
    label: 'Perturbation',
    min: 0,
    max: 0.5,
    step: 0.01,
    format: (v) => v.toFixed(2),
    title:
      'The seeded noise the roll-ups grow from, as a share of the shear; they start sooner with more',
  },
];

/** The debug panel's dye rows: how wide the band of dye laid along a curtain is along
 *  its length. The narrowest stays near a cell, the least the footprint texture can hold. */
export const BAND_WIDTH_RANGES: readonly SliderField<keyof BandBakeParams>[] = [
  {
    key: 'widthMinKm',
    label: 'Dye width min',
    min: 6,
    max: 24,
    step: 1,
    format: (v) => `${v} km`,
    title:
      'The band of dye laid along a curtain where it is narrowest (the spread of its cross-section)',
  },
  {
    key: 'widthMaxKm',
    label: 'Dye width max',
    min: 24,
    max: 96,
    step: 4,
    format: (v) => `${v} km`,
    title: 'The same where it is widest; a wide stretch is dimmer, its light spread out',
  },
  {
    key: 'widthLengthKm',
    label: 'Width change',
    min: 100,
    max: 600,
    step: 20,
    format: (v) => `${v} km`,
    title: 'How far along a curtain its width takes to change from one value to the next',
  },
];
