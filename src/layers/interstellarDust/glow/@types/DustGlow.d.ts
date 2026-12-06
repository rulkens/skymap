import type { AdditiveUpsample } from '../../../../@types/rendering/AdditiveUpsample';
import type { VolumeFieldRenderer } from '../../../../@types/rendering/VolumeFieldRenderer';
import type { DustVolume } from '../../volume/@types/DustVolume';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';

/** The glow view: a volume-field renderer that borrows the slot's pyramid, and its upsample. */
export type DustGlow = {
  readonly renderer: VolumeFieldRenderer<InterstellarDustFieldId>;
  readonly upsample: AdditiveUpsample;
  /** Borrows `volume` into the renderer when it is not the one already bound (a tier switch). */
  bind(volume: DustVolume): void;
  destroy(): void;
};
