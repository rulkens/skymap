import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { MeshBodyDef } from '../@types/MeshBodyDef';
import { MESH_SHADOW_SLOTS } from '../../../../../data/mesh/meshShadowMap';
import { createTextureResource } from '../../../resources/createTextureResource';
import { textureSpec } from '../../../resources/textureSpec';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';
import { MESH_SHADOW_DEPTH_FORMAT } from '../data/meshShadowDepthFormat.constants';

/**
 * The shadow array at `mapPx` (absent: the size it has), re-made when the size changes. Callers
 * keep no view across calls: a bind group over it is keyed on the texture, so a new size rebinds
 * itself.
 */
export function ensureMeshShadowMap(renderer: Resourced<MeshBodyDef>, mapPx?: number): GPUTexture {
  const { resources } = renderer;
  const current = resources.shadowMap;
  const px = mapPx ?? current.width;
  if (current.width === px) return current;
  current.destroy();
  const fresh = createTextureResource(
    renderer.device,
    textureSpec({
      size: [px, px, MESH_SHADOW_SLOTS],
      format: MESH_SHADOW_DEPTH_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
    `${renderer.label}.shadowMap`,
  );
  Object.assign(resources, { shadowMap: fresh });
  return fresh;
}
