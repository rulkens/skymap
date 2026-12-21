import { mat4 } from 'wgpu-matrix';
import type { VolumeFieldDefaults } from '../../../../../@types/data/volume/VolumeFieldDefaults';
import type { GpuVolume } from '../../../../../@types/rendering/GpuVolume';
import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';
import { buildCubeModelMatrix } from '../../../../../utils/math/buildCubeModelMatrix';
import { VOLUME_UNIFORMS } from '../data/volumeUniforms';
import { createVolumePaletteTexture } from './createVolumePaletteTexture';
import { destroyVolumeField } from './destroyVolumeField';
import { writeVolumePalette } from './writeVolumePalette';
import { gpuBuffer } from '../../../resources/gpuBuffer';

/** FadeUniforms: opacity f32 + 12 bytes pad. */
const FADE_BYTES = 16;

/**
 * Take ownership of `volume` as field `id`'s base (`volume.texture` is destroyed on a re-upload,
 * `unloadVolumeField` and `destroyRenderer`). A detail region attached under `id` stays bound.
 */
export function uploadVolumeField(
  renderer: VolumeFieldRenderer,
  id: string,
  volume: GpuVolume,
  statics: Pick<VolumeFieldDefaults, 'paletteId' | 'contrastCenter' | 'envelope'>,
): void {
  const { device, resources } = renderer;
  const existing = resources.fields.get(id);
  if (existing) destroyVolumeField(existing);
  const modelMatrix = buildCubeModelMatrix(volume.placement);
  const paletteTexture = createVolumePaletteTexture(device);
  writeVolumePalette(device, paletteTexture, statics.paletteId);
  resources.fields.set(id, {
    contrastCenter: statics.contrastCenter,
    envelopeInner: statics.envelope.inner,
    envelopeOuter: statics.envelope.outer,
    residentPaletteId: statics.paletteId,
    modelMatrix,
    invModelMatrix: mat4.inverse(modelMatrix),
    volume,
    paletteTexture,
    uniformBuffer: gpuBuffer(
      device,
      `scalarVolume-uniform-${id}`,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      VOLUME_UNIFORMS.size,
    ),
    fadeBuffer: gpuBuffer(
      device,
      `scalarVolume-fade-uniform-${id}`,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      FADE_BYTES,
    ),
  });
}
