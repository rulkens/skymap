import type { ExtinctionInput } from '../../../../@types/rendering/ExtinctionInput';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { OctreeDrawStream } from './OctreeDrawStream';
import type { StarFocusSphere } from './StarFocusSphere';

/**
 * One stream of the GPU cut for one source: the per-view camera and the
 * source-independent shader scalars. The lists stay on the GPU.
 */
export type StarCatalogCutDrawArgs = {
  readonly source: StarCatalogId;
  readonly stream: OctreeDrawStream;
  /** A sky-cubemap face: reads the capture cut, not the frame's. */
  readonly capture: boolean;
  /** Rebased about the cut's origin, not this view's eye. */
  readonly vp: Float32Array;
  readonly viewportPx: Vec2;
  readonly pxPerRad: number;
  readonly sizePx: number;
  readonly brightness: number;
  readonly glowOverlap: number;
  readonly aggregateIntensityCap: number;
  readonly focus: StarFocusSphere;
  readonly viewSlot: number;
  /** The dust row this view sampled, or null: the draw then takes the plain pipeline. */
  readonly extinction: ExtinctionInput | null;
};
