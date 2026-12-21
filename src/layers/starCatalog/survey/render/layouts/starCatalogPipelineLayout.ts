import { STAR_CUT_DRAW_LAYOUT } from '../../../octreeCut/render/layouts/starCutDrawLayout';
import { STAR_CAMERA_LAYOUT } from './starCameraLayout';
import { STAR_RECORDS_LAYOUT } from './starRecordsLayout';

/** The draw and pick pipelines' three groups; @group(1) is the octree cut's draw bind group. */
export const STAR_CATALOG_PIPELINE_LAYOUT = [
  STAR_CAMERA_LAYOUT,
  STAR_CUT_DRAW_LAYOUT,
  STAR_RECORDS_LAYOUT,
] as const;
