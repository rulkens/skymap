import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { IsmMapDef } from '../@types/IsmMapDef';
import { ISM_TEXTURES } from '../render/textures/ismTextures';
import { ismTexture } from '../resident/utils/ismTexture';

/**
 * Zero-fills the map, its dust blur and the cartesian bake: the no-geometry and generator-off
 * path. All-zero bytes are 0.0 in rgba16float, so only the row width (8 bytes a texel) matters.
 * A stale blur under a cleared map would darken every column, so all three clear together.
 */
export function clearIsmMapOutput(ism: Resourced<IsmMapDef>): void {
  for (const name of ['map', 'dustBlur', 'cartesian'] as const) {
    const [width, height] = ISM_TEXTURES[name].size;
    ism.device.queue.writeTexture(
      { texture: ismTexture(ism, name) },
      new Uint8Array(width * height * 8),
      { bytesPerRow: width * 8 },
      [width, height],
    );
  }
}
