import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';
import type { MeshBodyRendererOptions } from '../@types/MeshBodyRendererOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { keyed } from '../../../resources/keyed';
import { meshBuffers } from '../../../resources/meshBuffers';
import { scratch } from '../../../resources/scratch';
import { textureSpec } from '../../../resources/textureSpec';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import type { MeshAsset } from '../../../../../@types/data/mesh/MeshAsset';
import type { EnvBrdfTable } from '../../../../../@types/rendering/EnvBrdfTable';
import { CONTACT_SHADOW_UNIFORMS } from './uniforms/contactShadowUniforms';
import { MESH_BODY_SAMPLER } from './samplers/meshBodySampler';
import { MESH_BODY_UNIFORMS } from './uniforms/meshBodyUniforms';
import { MESH_LUT_SAMPLER } from './samplers/meshLutSampler';
import { MESH_SHADOW_COMPARE_SAMPLER } from './samplers/meshShadowCompareSampler';
import { MESH_SHADOW_DEPTH_UNIFORMS } from './uniforms/meshShadowDepthUniforms';
import { meshBodyPipeline } from './pipelines/meshBodyPipeline';
import { meshContactPipeline } from './pipelines/meshContactPipeline';
import { meshShadowPipeline } from './pipelines/meshShadowPipeline';
import { meshContactMaskTexture } from './textures/meshContactMaskTexture';
import { meshEnvBrdfTexture } from './textures/meshEnvBrdfTexture';
import { meshMapTextures } from './textures/meshMapTextures';
import { meshProbeTextures } from './textures/meshProbeTextures';
import { MESH_SHADOW_MAP_PLACEHOLDER } from './textures/meshShadowMapPlaceholder';

/**
 * meshBodyRenderer: lit triangle-mesh bodies, the AUTHORED surface in metres: unculled (glTF
 * `doubleSided` sheets), no proxy inflation, no analytic silhouette recovery. One pipeline for
 * every mesh; per-mesh buffers, textures and probe live in `meshes`, made by `setMesh`. An id
 * with no asset draws nothing, and none draws before the environment BRDF lands
 * (`setEnvBrdf`). It also owns the sun shadow array: one depth layer per slot,
 * re-rendered only when its body's mesh or mesh-frame sun moves (`encodeMeshShadows`), and the
 * contact decal pipeline the missions' contact-shadows pass draws with.
 */
export function createMeshBodyRenderer(
  device: GPUDevice,
  opts: MeshBodyRendererOptions,
): MeshBodyRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'meshBody',
      pipelines: {
        body: meshBodyPipeline(opts),
        contact: meshContactPipeline(opts),
        shadow: meshShadowPipeline,
      },
      resources: {
        bodySampler: MESH_BODY_SAMPLER,
        lutSampler: MESH_LUT_SAMPLER,
        shadowSampler: MESH_SHADOW_COMPARE_SAMPLER,
        // Bound off the ground, where every horizon rect is zero and the lookup reads nothing.
        horizonStandIn: textureSpec({
          size: [1, 1, 1],
          format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING,
        }),
        meshes: keyed((id, asset: MeshAsset) => ({
          geometry: meshBuffers({
            // Key order is the slot order of `MESH_VERTEX_SLOTS`.
            positions: asset.positions,
            normals: asset.normals,
            tangents: asset.tangents,
            uvs: asset.uvs,
            indices: asset.indices,
          }),
          ...meshMapTextures(id, asset),
          ...meshProbeTextures(id),
          uniforms: uniformBuffer(MESH_BODY_UNIFORMS.size),
          boundingRadiusM: scratch({ floats: 1 }),
        })),
        envBrdf: keyed((key, table: EnvBrdfTable) => ({ lut: meshEnvBrdfTexture(table) })),
        contacts: keyed((id, mask: ImageBitmap) => ({
          mask: meshContactMaskTexture(id, mask),
          uniforms: uniformBuffer(CONTACT_SHADOW_UNIFORMS.size),
        })),
        shadowMap: textureSpec(MESH_SHADOW_MAP_PLACEHOLDER),
        shadowLayers: keyed((layer) => ({
          matrix: uniformBuffer(MESH_SHADOW_DEPTH_UNIFORMS.size),
        })),
      },
    }),
  );
}
