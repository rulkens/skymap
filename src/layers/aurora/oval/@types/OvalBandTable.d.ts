import type { OvalFrame } from './OvalFrame';

/**
 * What the forecast grid says about each oval, in the shape the march reads: the two ovals'
 * charts (north, then south) and one row per azimuth. This is the whole of the grid's part in
 * the picture, so a new forecast means a new table and nothing else.
 *
 * `table`: per hemisphere, OVAL_BAND_SECTORS + 1 rows of four floats, row s at azimuth
 * 2 pi s / OVAL_BAND_SECTORS (the last repeats the first): the band's ridge as a chart radius,
 * km; its width, km; its strength 0..1 (0 where the forecast is weak: nothing is lit there); how
 * disturbed it is 0..1. Mirrored by `bandAt` in `shaders/aurora/fragment.wesl`.
 */
export type OvalBandTable = {
  readonly frames: readonly [OvalFrame, OvalFrame];
  readonly table: Float32Array<ArrayBuffer>;
};
