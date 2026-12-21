import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { VertexBufferSpec } from '../../../../@types/rendering/resources/VertexBufferSpec';

/** The planet's definition: one pipeline, the proxy sphere, and one instance record per planet. */
export type PlanetDef = RendererDef<
  { planet: RenderPipelineSpec },
  { mesh: MeshBuffersSpec<'positions'>; instances: VertexBufferSpec }
>;
