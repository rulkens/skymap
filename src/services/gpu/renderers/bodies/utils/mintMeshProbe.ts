import type { MeshProbe } from '../../../../../@types/rendering/MeshProbe';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../../compositions/appCubemapCaptures';
import { mipLevelCount } from '../../../lib/generateMipChain';
import { PROBE_FORMAT, PROBE_PREFILTER_PIPELINE } from '../../../lib/prefilterCubeGgxPipelines';
import { pipelineReady } from '../../../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { textureSpec } from '../../../resources/textureSpec';
import { createTextureResource } from '../../../resources/createTextureResource';

/**
 * A body's reflection probe. The capture writes the cube's mip 0 face by face and
 * `prefilterCubeGgx` renders the mips below it, so both textures are attachments as well as
 * sampled. The chain runs to 1 px: its last mip is the roughness-1 level the fragment's diffuse
 * term reads.
 */
export function mintMeshProbe(device: GPUDevice, id: string): MeshProbe {
  const faceSizePx = APP_CUBEMAP_CAPTURE_REGISTRY.probe.faceSizePx;
  const cube = createTextureResource(
    device,
    textureSpec(`meshBody-probe-${id}`, {
      size: [faceSizePx, faceSizePx, 6],
      format: PROBE_FORMAT,
      mipLevelCount: mipLevelCount(faceSizePx, faceSizePx),
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
  );
  const depth = createTextureResource(
    device,
    textureSpec(`meshBody-probe-depth-${id}`, {
      size: [faceSizePx, faceSizePx, 1],
      format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    }),
  );
  // The first capture's prefilter fetches this pipeline, so start it with the mesh.
  pipelineReady(device, PROBE_PREFILTER_PIPELINE);
  return { cube, depth };
}
