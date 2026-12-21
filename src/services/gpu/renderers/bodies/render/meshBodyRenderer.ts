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
import { MESH_VERTEX_SLOTS } from '../../../../../data/mesh/meshVertexSlots';
import { CONTACT_SHADOW_UNIFORMS } from '../data/contactShadowUniforms.constants';
import { MESH_BODY_SAMPLER } from '../data/meshBodySampler.constants';
import { MESH_BODY_UNIFORMS } from '../data/meshBodyUniforms.constants';
import { MESH_LUT_SAMPLER } from '../data/meshLutSampler.constants';
import { MESH_SHADOW_COMPARE_SAMPLER } from '../data/meshShadowCompareSampler.constants';
import { MESH_SHADOW_DEPTH_UNIFORMS } from '../data/meshShadowDepthUniforms.constants';
import { meshBodyPipeline } from './pipelines/meshBodyPipeline';
import { meshContactPipeline } from './pipelines/meshContactPipeline';
import { meshShadowPipeline } from './pipelines/meshShadowPipeline';
import { meshContactMaskTexture } from './textures/meshContactMaskTexture';
import { meshMapTextures } from './textures/meshMapTextures';
import { meshProbeTextures } from './textures/meshProbeTextures';
import { MESH_SHADOW_MAP_PLACEHOLDER } from './textures/meshShadowMapPlaceholder';

/**
 * meshBodyRenderer: lit triangle-mesh bodies, the AUTHORED surface in metres: unculled (glTF
 * `doubleSided` sheets), no proxy inflation, no analytic silhouette recovery. One pipeline for
 * every mesh; per-mesh buffers, textures and probe live in `meshes`, made by `setMesh`. An id
 * with no asset draws nothing. It also owns the sun shadow array: one depth layer per slot,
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
      specs: {
        body: meshBodyPipeline(opts),
        contact: meshContactPipeline(opts),
        shadow: meshShadowPipeline,
      },
      resources: {
        bodySampler: MESH_BODY_SAMPLER,
        lutSampler: MESH_LUT_SAMPLER,
        shadowSampler: MESH_SHADOW_COMPARE_SAMPLER,
        // Bound off the ground, where every horizon rect is zero and the lookup reads nothing.
        horizonStandIn: textureSpec('meshBody-horizon-stand-in', {
          size: [1, 1, 1],
          format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING,
        }),
        meshes: keyed('meshBody-mesh', (id, asset: MeshAsset) => ({
          geometry: meshBuffers(
            `meshBody-${id}`,
            MESH_VERTEX_SLOTS.map((slot) => asset[slot.field]),
            asset.indices,
          ),
          ...meshMapTextures(id, asset),
          ...meshProbeTextures(id),
          uniforms: uniformBuffer(`meshBody-uniform-${id}`, MESH_BODY_UNIFORMS.size),
          boundingRadiusM: scratch(`meshBody-bounds-${id}`, { floats: 1 }),
        })),
        contacts: keyed('meshBody-contact', (id, mask: ImageBitmap) => ({
          mask: meshContactMaskTexture(id, mask),
          uniforms: uniformBuffer(`meshBody-contact-uniform-${id}`, CONTACT_SHADOW_UNIFORMS.size),
        })),
        shadowMap: textureSpec('meshBody-shadow-map', MESH_SHADOW_MAP_PLACEHOLDER),
        shadowLayers: keyed('meshBody-shadow-layer', (layer) => ({
          matrix: uniformBuffer(
            `meshBody-shadow-uniform-${layer}`,
            MESH_SHADOW_DEPTH_UNIFORMS.size,
          ),
        })),
      },
    }),
  );
}
