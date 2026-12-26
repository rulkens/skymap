import type { EnvBrdfTable } from '../../../../../../@types/rendering/EnvBrdfTable';
import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { textureSpec } from '../../../../resources/textureSpec';

/**
 * The environment BRDF the mesh shader samples at (NoV, roughness), filled from `table`.
 * The fetcher has checked the texel count against the size, so the row stride follows from it.
 */
export function meshEnvBrdfTexture(table: EnvBrdfTable): TextureSpec {
  return textureSpec(
    {
      size: [table.width, table.height],
      format: table.format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    },
    { bytes: table.texels, bytesPerRow: table.texels.byteLength / table.height },
  );
}
