import type { DetailRegionDraw } from '../../../../@types/rendering/DetailRegionDraw';
import type { DustVolume } from '../../volume/@types/DustVolume';
import type { DustExtinctionUniformValues } from './DustExtinctionUniformValues';

/** One view's march: the committed pyramid, this frame's region and its texture, and the uniforms. */
export type DustExtinctionDraw = {
  readonly volume: DustVolume;
  readonly region: DetailRegionDraw | null;
  /** The region host's texture; null until it attaches one. */
  readonly regionTexture: GPUTexture | null;
  readonly uniforms: DustExtinctionUniformValues;
  /** `FrameView.viewSlot`: each slot owns its block of the uniform buffer. */
  readonly viewSlot: number;
};
