import type { LoadedFontAtlases } from '../../../../../../@types/rendering/LoadedFontAtlases';
import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { FONT_IDS } from '../../../../../../data/fonts';
import { textureSpec } from '../../../../resources/textureSpec';

/**
 * One 2D-array texture, a layer per registered font, filled from the decoded atlases. Every
 * layer has the same size (`buildFontAtlas` asserts it), so the first font sizes the texture.
 * RENDER_ATTACHMENT is required by `copyExternalImageToTexture` on some platforms.
 */
export function fontAtlasTexture(atlases: LoadedFontAtlases): TextureSpec {
  const { atlas } = atlases.metricsByFont[FONT_IDS[0]!];
  return textureSpec(
    {
      size: [atlas.width, atlas.height, FONT_IDS.length],
      format: 'rgba8unorm',
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    },
    { layers: atlases.bitmaps },
  );
}
