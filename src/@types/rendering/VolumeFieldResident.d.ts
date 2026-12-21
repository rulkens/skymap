import type { GpuVolume } from './GpuVolume';

/** One field the march can draw this frame: the loaded volume, what its row fixes, and its detail region. */
export type VolumeFieldResident<Id extends string> = {
  readonly id: Id;
  readonly volume: GpuVolume;
  /** Contrast window centre in LUT space: a property of the data and palette, not a setting. */
  readonly contrastCenter: number;
  readonly envelope: { readonly inner: number; readonly outer: number };
  /** The detail region's 3D texture, which its host owns; null while none is attached. */
  readonly region: GPUTexture | null;
};
