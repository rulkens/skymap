import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { weslF32Constant } from '../wesl/weslF32Constant';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/splatSilhouette.wesl'),
  'utf-8',
);

/** `lib/splatSilhouette.wesl`'s own constants, under its names: its TS twin runs on these. */
export const SPLAT_SILHOUETTE_CONSTANTS = {
  SPLAT_CUT: weslF32Constant(SOURCE, 'SPLAT_CUT'),
  SPLAT_UNBOUNDED: weslF32Constant(SOURCE, 'SPLAT_UNBOUNDED'),
  SPLAT_DISC_FLOOR: weslF32Constant(SOURCE, 'SPLAT_DISC_FLOOR'),
  SPLAT_DEPTH_FLOOR: weslF32Constant(SOURCE, 'SPLAT_DEPTH_FLOOR'),
};
