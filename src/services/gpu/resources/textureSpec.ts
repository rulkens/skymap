import type { TextureContents } from '../../../@types/rendering/resources/TextureContents';
import type { TextureSpec } from '../../../@types/rendering/resources/TextureSpec';

/**
 * A texture of fixed descriptor, materialised to a `GPUTexture` (bound by its default view). Pick
 * it over `keyed` when there is one shape, and over `mapLayers` when it is not a body's map set.
 * Only a named setter that owns its texture may replace it.
 */
export function textureSpec(
  label: string,
  descriptor: TextureSpec['descriptor'],
  initial?: TextureContents,
): TextureSpec {
  return initial === undefined
    ? { kind: 'texture', label, descriptor }
    : { kind: 'texture', label, descriptor, initial };
}
