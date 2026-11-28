import type { EyeFoveaDetailSlot } from '../@types/EyeFoveaDetailSlot';
import { EYE_FOVEA_DETAIL_FILE } from '../data/eyeAssetFiles.constants';
import { loadEyeDataMap } from './loadEyeDataMap';

/** The fovea's capillary map, shared by the draws that read it; one fetch attempt, on the first
 * `texture()`: a failed load keeps the stand-in rather than refetching every frame. */
export function createFoveaDetailSlot(device: GPUDevice): EyeFoveaDetailSlot {
  // Every distance at its range's end and a zero mean: no capillary anywhere.
  const standIn = device.createTexture({
    label: 'eye-fovea-detail-stand-in',
    size: [1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: standIn }, new Uint8Array([255, 255, 0, 0]), {}, [1, 1]);
  let texture = standIn;
  let load: AbortController | null = null;
  let pending = false;
  const start = (): AbortController => {
    const controller = new AbortController();
    pending = true;
    loadEyeDataMap(device, EYE_FOVEA_DETAIL_FILE, 'eye-fovea-detail', controller.signal).then(
      (loaded) => {
        pending = false;
        if (controller.signal.aborted) {
          loaded.destroy(); // destroyed while the last write settled
          return;
        }
        texture = loaded;
      },
      (error: unknown) => {
        pending = false;
        if (!controller.signal.aborted) console.warn('eye: fovea detail', error);
      },
    );
    return controller;
  };
  return {
    texture() {
      load ??= start();
      return texture;
    },
    loading: () => pending,
    destroy() {
      load?.abort();
      if (texture !== standIn) texture.destroy();
      standIn.destroy();
    },
  };
}
