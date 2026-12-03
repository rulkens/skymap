import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

// The crop rule (spec §4): a level is whole 6×6 and 4×4 blocks per z slice after three halvings,
// so x and y come in 96s (8 × 12); z only has to halve three times.
export const CROP_RULE_MULTIPLE: Vec3 = [96, 96, 8];
