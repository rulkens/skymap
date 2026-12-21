import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { SamplerSpec } from '../../../src/@types/rendering/resources/SamplerSpec';

/** The MVS mesh (opaque, unlit, writes depth) and its wireframe overlay, one line-list pipeline per edge class. */
export type TexturedMeshDef = RendererDef<
  { mesh: RenderPipelineSpec; manifoldWire: RenderPipelineSpec; openWire: RenderPipelineSpec },
  { sampler: SamplerSpec }
>;
