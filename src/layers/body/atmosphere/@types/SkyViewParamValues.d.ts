import type { StructLayout } from '../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { SKY_VIEW_PARAMS_LAYOUT } from '../data/atmosphereStructLayouts.constants';

/** What `SkyViewParams` (the sky-view bake's per-frame block) is written from. */
export type SkyViewParamValues =
  typeof SKY_VIEW_PARAMS_LAYOUT extends StructLayout<infer V> ? V : never;
