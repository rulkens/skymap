import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MeshAsset } from '../../../../../@types/data/mesh/MeshAsset';
import type { EnvBrdfTable } from '../../../../../@types/rendering/EnvBrdfTable';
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
    /** One entry per resident mesh body, made from its `MeshAsset` by `setMesh`: its geometry, textures and uniforms. */
    meshes: KeyedSpec<MeshBodySpecs, MeshAsset>;
    /** The environment BRDF under its one key, made from the fetched table by `setEnvBrdf`; empty until it lands. */
    envBrdf: KeyedSpec<{ lut: TextureSpec }, EnvBrdfTable>;
    /** One entry per body with a contact decal, made from the decal's mask image. */
    contacts: KeyedSpec<MeshContactSpecs, ImageBitmap>;
    /** The sun shadow array, one depth layer per slot: 1x1 until `ensureMeshShadowMap` re-makes it at the tuned size. */
    shadowMap: TextureSpec;
    /** One light-matrix uniform per shadow-map layer, keyed by layer index and made on first use. */
    shadowLayers: KeyedSpec<{ matrix: UniformBufferSpec }>;
  }
>;
