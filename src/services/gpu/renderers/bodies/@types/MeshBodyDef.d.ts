import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MeshAsset } from '../../../../../@types/data/mesh/MeshAsset';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { MeshBodySpecs } from './MeshBodySpecs';
import type { MeshContactSpecs } from './MeshContactSpecs';

/**
 * The mesh body renderer's definition: the lit mesh, its contact decal and the sun-shadow depth
 * pass, all declared whole by every row that draws any of them. `meshes` holds each resident
 * body's GPU objects (made by `setMesh`, freed by `clearMesh`); one uniform matrix per shadow
 * layer is made on its first use.
 */
export type MeshBodyDef = RendererDef<
  { body: RenderPipelineSpec; contact: RenderPipelineSpec; shadow: RenderPipelineSpec },
  {
    bodySampler: SamplerSpec;
    lutSampler: SamplerSpec;
    shadowSampler: SamplerSpec;

    /** 1x1 texture bound off the ground, where every horizon rect is zero and the lookup reads nothing. */
    horizonStandIn: TextureSpec;
    meshes: KeyedSpec<MeshBodySpecs, MeshAsset>;
    contacts: KeyedSpec<MeshContactSpecs, ImageBitmap>;
    /** The sun shadow array, one depth layer per slot: 1x1 until `ensureMeshShadowMap` re-makes it at the tuned size. */
    shadowMap: TextureSpec;
    shadowLayers: KeyedSpec<{ matrix: UniformBufferSpec }>;
  }
>;
