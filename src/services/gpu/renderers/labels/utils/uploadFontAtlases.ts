import type { LoadedFontAtlases } from '../../../../../@types/rendering/LoadedFontAtlases';

/** Copy each font's bitmap into its layer of the atlas array texture (every layer has the same size). */
export function uploadFontAtlases(
  device: GPUDevice,
  texture: GPUTexture,
  atlases: LoadedFontAtlases,
): void {
  for (let i = 0; i < atlases.bitmaps.length; i++) {
    const bitmap = atlases.bitmaps[i];
    if (bitmap == null) continue;
    device.queue.copyExternalImageToTexture(
      { source: bitmap },
      { texture, origin: { x: 0, y: 0, z: i } },
      [texture.width, texture.height],
    );
  }
}
