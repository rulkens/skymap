import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { StarCutArgs } from '../../octreeCut/@types/StarCutArgs';
import type { StarCutRecord } from '../../octreeCut/@types/StarCutRecord';
import type { StarSourceRecord } from './StarSourceRecord';

/**
 * The survey stars. `kneed` / `linear` are keyed by compression, not stream (a main view's
 * aggregates draw linear for the upsample to knee; a capture face has no upsample). `Extincted` / `Plain`
 * is the dust variant: a view that sampled no row draws plain. The three
 * compute specs are the octree cut's kernels. A camera ring holds one `StarUniforms` block per
 * view slot, per stream (the aggregate stream rasterises a low-res target, so its viewport and
 * pxPerRad differ from the leaf's); a recorded draw reads its buffer only at submit, so one
 * shared block would hand every draw the LAST write (docs/RENDERER.md landmine #1).
 */
export type StarCatalogDef = RendererDef<
  {
    kneedExtincted: RenderPipelineSpec;
    linearExtincted: RenderPipelineSpec;
    kneedPlain: RenderPipelineSpec;
    linearPlain: RenderPipelineSpec;
    histogram: ComputePipelineSpec;
    pickThreshold: ComputePipelineSpec;
    emit: ComputePipelineSpec;
  },
  {
    /** The law's kRgb (`@group(3)`), rewritten by every extincted draw. */
    extinctionKRgb: UniformBufferSpec;
    leafCamera: UniformBufferSpec;
    aggregateCamera: UniformBufferSpec;
    leafStream: UniformBufferSpec;
    aggregateStream: UniformBufferSpec;
    /** Each loaded catalog's GPU cut and records, by catalog id: built by `uploadStarCatalog`, freed by `releaseStarCatalog`. */
    sources: KeyedSpec<StarSourceRecord, StarCutArgs>;
    /** A source's sky-capture cut, built by the first capture (most sessions never bake a cubemap). */
    captureCuts: KeyedSpec<StarCutRecord, StarCutArgs>;
  }
>;
