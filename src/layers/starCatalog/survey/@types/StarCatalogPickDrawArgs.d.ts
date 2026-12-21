import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { StarFocusSphere } from '../../octreeCut/@types/StarFocusSphere';

/** One source's pick draw: the pick view's camera and the base dot size; the leaves it draws are the frame cut's list. */
export type StarCatalogPickDrawArgs = {
  /** Rebased about the cut's origin, like the visual draw's. */
  readonly vp: Float32Array;
  readonly viewportPx: Vec2;
  readonly pxPerRad: number;
  readonly sizePx: number;
  readonly focus: StarFocusSphere;
  /** The survey's pick code, stamped by the fragment. */
  readonly pickCode: number;
  /** `@group(3)`: the placeholder, since the pick view samples no row. */
  readonly extinction: GPUBindGroup;
};
