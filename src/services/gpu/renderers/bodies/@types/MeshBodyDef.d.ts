import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MeshResources } from '../../../../../@types/rendering/MeshResources';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { StateSpec } from '../../../../../@types/rendering/resources/StateSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { MeshShadowState } from './MeshShadowState';

/**
 * The mesh body renderer's definition: the lit mesh, its contact decal and the sun-shadow depth
 * pass, all declared whole by every row that draws any of them. `meshes` holds each resident
 * body's GPU objects (filled by `setMesh`, emptied by `clearMesh`); `shadow` the shadow array
 * and what its layers hold; one uniform matrix per layer is made on its first use.
 */
export type MeshBodyDef = RendererDef<
  { body: RenderPipelineSpec; contact: RenderPipelineSpec; shadow: RenderPipelineSpec },
  {
    bodySampler: SamplerSpec;
    lutSampler: SamplerSpec;
    shadowSampler: SamplerSpec;
    horizonStandIn: TextureSpec;
    meshes: RegistrySpec<string, MeshResources>;
    shadow: StateSpec<MeshShadowState>;
    shadowLayers: KeyedSpec<{ matrix: UniformBufferSpec }>;
    bodyScratch: ScratchSpec<Float32Array>;
    contactScratch: ScratchSpec<Float32Array>;
    shadowScratch: ScratchSpec<Float32Array>;
  }
>;
