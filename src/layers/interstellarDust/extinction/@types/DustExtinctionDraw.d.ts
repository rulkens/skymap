import type { DetailRegionDraw } from '../../../../@types/rendering/DetailRegionDraw';
import type { DustVolume } from '../../volume/@types/DustVolume';

/** One view's march: the borrowed pyramid, this frame's region draw, and its packed uniforms. */
export type DustExtinctionDraw = {
  readonly volume: DustVolume;
  readonly region: DetailRegionDraw | null;
  readonly uniforms: Float32Array<ArrayBuffer>;
  /** `FrameView.viewSlot`: each slot owns its uniform buffer. */
  readonly viewSlot: number;
};
