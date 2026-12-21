import type { ExtinctionRenderer } from '../@types/ExtinctionRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { textureSpec } from '../../../resources/textureSpec';
import { uniformBuffer } from '../../../resources/uniformBuffer';

/**
 * extinctionRenderer — the dust's extinction row as a star consumer binds it. `placeholder` is 1×1,
 * so consumers clamp texel coordinates to `textureDimensions`: an out-of-bounds load may return
 * w = 1, a nonzero column.
 */
export function createExtinctionRenderer(device: GPUDevice, owner: string): ExtinctionRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: `${owner}Extinction`,
      pipelines: {},
      resources: {
        placeholder: textureSpec({
          size: { width: 1, height: 1, depthOrArrayLayers: 1 },
          format: 'rgba32uint',
          usage: GPUTextureUsage.TEXTURE_BINDING,
        }),
        kRgb: uniformBuffer(16), // vec3f is 12 bytes; a uniform binding rounds up to 16
        kRgbWritten: scratch({ floats: 4 }),
      },
    }),
  );
}
