/** VolumeFieldGpu — the volume renderer's record per uploaded field. Tunables are read per frame
 *  through `settingsOf`, never mirrored here. */

import type { Mat4 } from 'wgpu-matrix';
import type { ScalarFieldPaletteId } from '../../../../../../packages/shared/src/@types/data/volume/ScalarFieldPaletteId';
import type { GpuVolume } from '../../../../../@types/rendering/GpuVolume';

export type VolumeFieldGpu = {
  /** From `uploadVolumeField`'s statics; see `VolumeFieldDefaults`. */
  contrastCenter: number;
  envelopeInner: number;
  envelopeOuter: number;
  /** What `paletteTexture` holds, not the setting: `syncVolumePalette` re-uploads when they differ. */
  residentPaletteId: ScalarFieldPaletteId;
  modelMatrix: Mat4;
  invModelMatrix: Mat4;
  volume: GpuVolume;
  paletteTexture: GPUTexture;
  uniformBuffer: GPUBuffer;
  /** FadeUniforms: opacity f32 + 12 bytes pad. */
  fadeBuffer: GPUBuffer;
};
