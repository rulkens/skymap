import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../../../compositions/appCubemapCaptures';
import { mipLevelCount } from '../../../../lib/generateMipChain';
import { PROBE_FORMAT } from '../../../../lib/prefilterCubeGgxPipelines';
import { textureSpec } from '../../../../resources/textureSpec';

/**
 * A body's reflection probe. The capture writes the cube's mip 0 face by face and
 * `prefilterCubeGgx` renders the mips below it, so both textures are attachments as well as
 * sampled. The chain runs to 1 px: its last mip is the roughness-1 level the fragment's diffuse
 * term reads.
 */
export function meshProbeTextures(id: string): { probeCube: TextureSpec; probeDepth: TextureSpec } {
  const faceSizePx = APP_CUBEMAP_CAPTURE_REGISTRY.probe.faceSizePx;
  return {
    probeCube: textureSpec(`meshBody-probe-${id}`, {
      size: [faceSizePx, faceSizePx, 6],
      format: PROBE_FORMAT,
      mipLevelCount: mipLevelCount(faceSizePx, faceSizePx),
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
    probeDepth: textureSpec(`meshBody-probe-depth-${id}`, {
      size: [faceSizePx, faceSizePx, 1],
      format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    }),
  };
}
