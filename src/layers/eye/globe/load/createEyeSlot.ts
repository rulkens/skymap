/**
 * createEyeSlot — the one way the eye's files become a renderer, for the app's Layer and the look
 * bench alike: fetch the model and maps, build the renderer on commit, destroy it on release.
 * The committed value keeps its bitmaps (the bench's labels read sclera pixels); release and a
 * dropped fetch close them, as the GC cannot.
 */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import type { EyeAssets } from '../@types/EyeAssets';
import type { EyeRenderer } from '../@types/EyeRenderer';
import type { EyeRendererOptions } from '../../../../@types/eye/EyeRendererOptions';
import type { EyeSlot } from '../@types/EyeSlot';
import { createEyeRenderer } from '../render/createEyeRenderer';
import { eyeFetcher } from './eyeFetcher';

const closeMaps = ({ maps }: EyeAssets): void => {
  for (const bitmap of Object.values(maps)) bitmap.close();
};

/** `requestRender` wakes the host's loop when a texture a sub-layer fetches on its first draw lands. */
export function createEyeSlot(
  device: GPUDevice,
  options: EyeRendererOptions,
  requestRender: () => void,
): EyeSlot {
  let renderer: EyeRenderer | null = null;
  return {
    renderer: () => renderer,
    slot: createAssetSlot<EyeAssets, void>({
      name: 'eye',
      fetch: eyeFetcher,
      commit: async ({
        geometry,
        maps,
        retinaMaterial,
        blueNoiseMask,
        retinaOct,
        nerveSheathChart,
      }) => {
        renderer?.destroy(); // a reload commits again over a live renderer
        renderer = createEyeRenderer(
          device,
          options,
          geometry,
          maps,
          retinaMaterial,
          blueNoiseMask,
          retinaOct,
          nerveSheathChart,
          requestRender,
        );
      },
      dispose: closeMaps,
      onRelease: (assets) => {
        renderer?.destroy();
        renderer = null;
        closeMaps(assets);
      },
    }),
  };
}
