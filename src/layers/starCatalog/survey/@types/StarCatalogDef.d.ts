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
 * aggregates draw linear for the upsample to knee; a capture face has no upsample). The three
 * compute specs are the octree cut's kernels. A camera ring holds one `StarUniforms` block per
 * view slot, per stream (the aggregate stream rasterises a low-res target, so its viewport and
 * pxPerRad differ from the leaf's); a recorded draw reads its buffer only at submit, so one
 * shared block would hand every draw the LAST write (docs/RENDERER.md landmine #1).
 */
export type StarCatalogDef = RendererDef<
  {
    kneed: RenderPipelineSpec;
    linear: RenderPipelineSpec;
    histogram: ComputePipelineSpec;
    pickThreshold: ComputePipelineSpec;
    emit: ComputePipelineSpec;
  },
  {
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
