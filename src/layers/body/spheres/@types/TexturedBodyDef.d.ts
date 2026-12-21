import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { TexturedBodyResourceSpecs } from './TexturedBodyResourceSpecs';

/** The textured sphere's definition: one pipeline for every body, per-body maps and uniforms. */
export type TexturedBodyDef = RendererDef<{ body: RenderPipelineSpec }, TexturedBodyResourceSpecs>;
