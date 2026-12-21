import type { GalaxyCategory } from '../../../../@types/galaxy/GalaxyCategory';

/** `category` u32 encoding, append-only; `generate.wesl` compares `gen.category` against these literals (parity test). */
export const CATEGORY_CODE: Record<GalaxyCategory, number> = {
  elliptical: 0,
  lenticular: 1,
  spiral: 2,
  barred: 3,
  irregular: 4,
};
