/**
 * meshBodyRenderer: lit triangle-mesh bodies, the AUTHORED surface in metres: unculled (glTF
 * `doubleSided` sheets), no proxy inflation, no analytic silhouette recovery. One pipeline for
 * every mesh; per-mesh buffers, textures and probe live in `meshes`, filled by `setMesh`. An id
 * with no asset draws nothing. It also owns the sun shadow array: one depth layer per slot,
 * re-rendered only when its body's mesh or mesh-frame sun moves (`dispatchMeshShadows`), and the
 * contact decal pipeline the missions' contact-shadows pass draws with.
 */

import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';
import type { MeshBodyRendererOptions } from '../@types/MeshBodyRendererOptions';
import type { MeshShadowState } from '../@types/MeshShadowState';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { keyed } from '../../../resources/keyed';
import { registry } from '../../../resources/registry';
import { scratch } from '../../../resources/scratch';
import { stateSpec } from '../../../resources/stateSpec';
import { textureSpec } from '../../../resources/textureSpec';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { MESH_SHADOW_SLOTS } from '../../../../../data/mesh/meshShadowMap';
import type { MeshResources } from '../../../../../@types/rendering/MeshResources';
import { CONTACT_SHADOW_UNIFORMS } from '../data/contactShadowUniforms';
import { MESH_BODY_SAMPLER } from '../data/meshBodySampler';
import { MESH_BODY_UNIFORMS } from '../data/meshBodyUniforms';
import { MESH_LUT_SAMPLER } from '../data/meshLutSampler';
import { MESH_SHADOW_COMPARE_SAMPLER } from '../data/meshShadowCompareSampler';
import { MESH_SHADOW_DEPTH_UNIFORMS } from '../data/meshShadowDepthUniforms';
import { meshBodyPipeline } from './pipelines/meshBodyPipeline';
import { meshContactPipeline } from './pipelines/meshContactPipeline';
import { meshShadowPipeline } from './pipelines/meshShadowPipeline';

const floatsOf = (bytes: number) => () => new Float32Array(bytes / 4);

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
        meshes: registry<string, MeshResources>('meshBody-meshes'),
        shadow: stateSpec(
          'meshBody-shadow',
          (): MeshShadowState => ({
            map: null,
            layers: new Array<null>(MESH_SHADOW_SLOTS).fill(null),
            ranked: [],
          }),
        ),
        shadowLayers: keyed('meshBody-shadow-layer', (layer) => ({
          matrix: uniformBuffer(
            `meshBody-shadow-uniform-${layer}`,
            MESH_SHADOW_DEPTH_UNIFORMS.size,
          ),
        })),
        bodyScratch: scratch('meshBody-uniform-scratch', floatsOf(MESH_BODY_UNIFORMS.size)),
        contactScratch: scratch('meshBody-contact-scratch', floatsOf(CONTACT_SHADOW_UNIFORMS.size)),
        shadowScratch: scratch(
          'meshBody-shadow-scratch',
          floatsOf(MESH_SHADOW_DEPTH_UNIFORMS.size),
        ),
      },
    }),
  );
}
