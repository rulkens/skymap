import type { OutputProjection } from '../../../../../@types/rendering/OutputProjection';

/** The shader's `KIND_PINHOLE` / `KIND_EQUIDISTANT` in `lib/projectLabel.wesl`. */
export const OUTPUT_PROJECTION_KIND_CODE: Readonly<Record<OutputProjection['kind'], number>> = {
  pinhole: 0,
  equidistant: 1,
};
