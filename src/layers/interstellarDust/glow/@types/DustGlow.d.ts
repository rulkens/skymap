import type { AdditiveUpsample } from '../../../../@types/rendering/AdditiveUpsample';
import type { VolumeFieldRenderer } from '../../../../@types/rendering/VolumeFieldRenderer';
import type { DustVolume } from '../../volume/@types/DustVolume';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';

/** The glow view: a volume-field renderer that borrows the slot's pyramid, and its upsample. */
export type DustGlow = {
  readonly renderer: VolumeFieldRenderer<InterstellarDustFieldId>;
  readonly upsample: AdditiveUpsample;
  /** Borrows `volume` into the renderer; the slot calls it once per commit. */
  bind(volume: DustVolume): void;
  destroy(): void;
};
