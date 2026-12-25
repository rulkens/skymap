import type { ExtinctionVariant } from '../../../@types/ExtinctionVariant';
import { STAR_CUT_DRAW_LAYOUT } from '../../../octreeCut/render/layouts/starCutDrawLayout';
import { STAR_CAMERA_LAYOUT } from './starCameraLayout';
import { STAR_RECORDS_LAYOUT } from './starRecordsLayout';
import { STAR_EXTINCTION_LAYOUT } from './starExtinctionLayout';

const PLAIN = [STAR_CAMERA_LAYOUT, STAR_CUT_DRAW_LAYOUT, STAR_RECORDS_LAYOUT] as const;

/**
 * The draw and pick pipelines' groups by variant; @group(1) is the octree cut's draw bind group.
 * The extincted variant adds the dust's extinction group last, so the plain groups keep their indices.
 */
export const STAR_CATALOG_PIPELINE_LAYOUT = {
  plain: PLAIN,
  extincted: [...PLAIN, STAR_EXTINCTION_LAYOUT],
} as const satisfies Record<ExtinctionVariant, readonly unknown[]>;
