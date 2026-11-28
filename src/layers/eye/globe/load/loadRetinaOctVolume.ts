/**
 * loadRetinaOctVolume — the retina OCT's flattened scan (`retina-oct.json` `volume`) as one 3D
 * texture in the best format the device samples as 3D, its levels coarse to fine. The density
 * pyramid's pieces, not its loader: that one sizes levels from dims, and this pyramid's partial
 * mips are padded to whole blocks, so each write takes the sidecar's `copyDims` and `byteLength`.
 * On any error, abort included, the texture is destroyed.
 */

import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { TEXTURE_BYTES_PER_TEXEL } from '../../../../data/gpu/textureBytesPerTexel';
import { levelByteLength } from '../../../../utils/gpu/memory/levelByteLength';
import { scopedGpuCall } from '../../../../utils/gpu/scopedGpuCall';
import { pickVolumePyramidFormat } from '../../../../utils/volume/pickVolumePyramidFormat';
import type { EyeRetinaOct } from '../@types/retinaOct/EyeRetinaOct';
import { EYE_RETINA_OCT_FILE } from '../data/eyeAssetFiles.constants';

const ignoreProgress = (): void => {};

export async function loadRetinaOctVolume(
  device: GPUDevice,
  oct: EyeRetinaOct,
  signal: AbortSignal,
): Promise<GPUTexture> {
  const { format, gpuFormat, blockEdge } = pickVolumePyramidFormat(device.features);
  const bytesPerTexel = TEXTURE_BYTES_PER_TEXEL[gpuFormat]!;
  const { dims, levels } = oct.volume;
  // Assigned in the scoped call's closure, which TS's narrowing cannot see.
  let texture = undefined as GPUTexture | undefined;
  try {
    await scopedGpuCall(device, () => {
      texture = device.createTexture({
        label: 'eye-retina-oct',
        size: { width: dims[0], height: dims[1], depthOrArrayLayers: dims[2] },
        mipLevelCount: levels.length,
        format: gpuFormat,
        dimension: '3d',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
    });
    const target = texture!;
    for (let mip = levels.length - 1; mip >= 0; mip--) {
      const { file, copyDims, byteLength } = levels[mip]!.files[format];
      const url = dataUrl(EYE_RETINA_OCT_FILE.replace(/[^/]+$/, file));
      const bytes = await fetchWithProgress(url, signal, ignoreProgress);
      if (bytes.byteLength !== byteLength) {
        throw new Error(`retina OCT: ${url} is ${bytes.byteLength} B, expected ${byteLength}`);
      }
      const [width, height, depth] = copyDims;
      await scopedGpuCall(device, () =>
        device.queue.writeTexture(
          { texture: target, mipLevel: mip },
          bytes,
          // A compressed copy counts in blocks: a row is one row of blocks.
          {
            bytesPerRow: levelByteLength(width, blockEdge, 1, bytesPerTexel),
            rowsPerImage: height / blockEdge,
          },
          { width, height, depthOrArrayLayers: depth },
        ),
      );
    }
    return target;
  } catch (error) {
    texture?.destroy();
    throw error;
  }
}
