import { MESH_SHADOW_SLOTS } from '../../../../../../data/mesh/meshShadowMap';
import { MESH_SHADOW_DEPTH_FORMAT } from '../../data/meshShadowDepthFormat.constants';

/** The shadow array before the first `encodeMeshShadows`: 1x1, so a boot with no mesh pays for no depth map. */
export const MESH_SHADOW_MAP_PLACEHOLDER: Omit<GPUTextureDescriptor, 'label'> = {
  size: [1, 1, MESH_SHADOW_SLOTS],
  format: MESH_SHADOW_DEPTH_FORMAT,
  usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
};
