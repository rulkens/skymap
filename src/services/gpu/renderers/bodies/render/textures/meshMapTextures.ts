import type { MeshTextureField } from '../../../../../../@types/data/mesh/MeshTextureField';
import type { MeshAsset } from '../../../../../../@types/data/mesh/MeshAsset';
import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { MESH_TEXTURE_SLOTS } from '../../../../../../data/mesh/meshTextureSlots';
import { mipLevelCount } from '../../../../lib/generateMipChain';
import { textureSpec } from '../../../../resources/textureSpec';

/** The mipped material maps of `asset` (sized to its bitmaps), one texture per `MESH_TEXTURE_SLOTS` field. */
export function meshMapTextures(
  id: string,
  asset: MeshAsset,
): Record<MeshTextureField, TextureSpec> {
  return Object.fromEntries(
    MESH_TEXTURE_SLOTS.map((slot) => {
      const { width, height } = asset[slot.field];
      return [
        slot.field,
        textureSpec(`meshBody-${slot.field}-${id}`, {
          size: [width, height, 1],
          format: slot.format,
          mipLevelCount: mipLevelCount(width, height),
          // RENDER_ATTACHMENT is required: generateMipChain renders each level below 0 as a downsample pass.
          usage:
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.COPY_DST |
            GPUTextureUsage.RENDER_ATTACHMENT,
        }),
      ];
    }),
  ) as Record<MeshTextureField, TextureSpec>;
}
