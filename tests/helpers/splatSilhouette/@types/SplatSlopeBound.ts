import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';

/** `splatBound`'s tangent-slope rectangle; `null` when nothing is in front of the camera plane. */
export type SplatSlopeBound = { lo: Vec2; hi: Vec2 } | null;
