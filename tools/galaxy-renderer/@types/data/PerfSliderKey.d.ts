/**
 * PerfSliderKey — the PERFORMANCE section's `render.*` knobs: each is a plain
 * number on `RenderSettings`, unlike the galaxy sliders, which span two bags.
 */
export type PerfSliderKey =
  | 'fieldDivisor'
  | 'dustDivisor'
  | 'extrasDivisor'
  | 'shellsDivisor'
  | 'digDivisor'
  | 'youngDivisor'
  | 'hiiNearFadeStart'
  | 'hiiNearFadeEnd'
  | 'starGrainFeatureScaleNear'
  | 'starGrainFeatureScaleFar'
  | 'starGrainWarpAmp'
  | 'starGrainLodBias'
  | 'starGrainFootprintAniso'
  | 'starGrainMean'
  | 'cutFloor';
