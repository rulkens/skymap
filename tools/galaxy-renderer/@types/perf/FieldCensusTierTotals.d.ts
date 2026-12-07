import type { FieldCensusInstance } from './FieldCensusInstance';

/** One tier at one pose, summed over its instances; areas are target texels. */
export type FieldCensusTierTotals = {
  instances: number;
  dead: number;
  cls: Record<FieldCensusInstance['cls'], number>;
  quadOffscreen: number;
  survivorsNow: number;
  survivorsT2: number;
  rasterFullscreen: number;
  rasterQuad: number;
  passLine: number;
  passFwd: number;
  t1: number;
  t2: number;
  t3: { floor: number; raster: number; pass: number; culled: number; lightDropped: number }[];
  smooth: { now4: number; now8: number; t24: number; t28: number };
  peakPct: Record<string, number>;
  /** Rasterised and passing texels per `size`-texel screen tile, row-major, `nx` by `ny`. */
  tiles: { size: number; nx: number; ny: number; raster: number[]; pass: number[] };
};
