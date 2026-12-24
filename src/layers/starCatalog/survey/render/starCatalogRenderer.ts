import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { keyed } from '../../../../services/gpu/resources/keyed';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { VIEW_SLOT_COUNT } from '../../../../data/rendering/viewSlotCount.constants';
import { CUT_STREAM_BYTES } from '../../../../services/gpu/octree/octreeCutLayout';
import { starCutPipeline } from '../../octreeCut/render/pipelines/starCutPipeline';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarCatalogRendererOptions } from '../@types/StarCatalogRendererOptions';
import type { StarCutArgs } from '../../octreeCut/@types/StarCutArgs';
import { starCutRecord } from '../../octreeCut/utils/starCutRecord';
import { STAR_CAMERA_STRIDE_BYTES } from '../data/starCameraStrideBytes.constants';
import { starSourceRecord } from '../utils/gpu/starSourceRecord';
import { starCatalogPipeline } from './pipelines/starCatalogPipeline';

/**
 * starCatalogRenderer — the survey (Gaia bin) stars as additive point sprites in the depthless
 * HDR accumulation. Records are two u32 each (`packStarGpuRecords`), vertex-pulled and rebuilt
 * against their node's box. Per-catalog GPU state lives in the keyed `sources` (and, once a
 * sky capture runs, `captureCuts`), built by `uploadStarCatalog`; its CPU ledger is the Layer runtime's; the cut's kernels and both draw pipelines are specs.
 */
export function createStarCatalogRenderer(
  device: GPUDevice,
  { targetFormat }: StarCatalogRendererOptions,
): StarCatalogRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'starCatalog',
      pipelines: {
        kneedExtincted: starCatalogPipeline({
          label: 'star-catalog-kneed-extincted-pipeline',
          entryPoint: 'fs',
          variant: 'extincted',
          targetFormat,
        }),
        linearExtincted: starCatalogPipeline({
          label: 'star-catalog-linear-extincted-pipeline',
          entryPoint: 'fsLinear',
          variant: 'extincted',
          targetFormat,
        }),
        kneedPlain: starCatalogPipeline({
          label: 'star-catalog-kneed-plain-pipeline',
          entryPoint: 'fs',
          variant: 'plain',
          targetFormat,
        }),
        linearPlain: starCatalogPipeline({
          label: 'star-catalog-linear-plain-pipeline',
          entryPoint: 'fsLinear',
          variant: 'plain',
          targetFormat,
        }),
        histogram: starCutPipeline({ entryPoint: 'histogram' }),
        pickThreshold: starCutPipeline({ entryPoint: 'pickThreshold' }),
        emit: starCutPipeline({ entryPoint: 'emit' }),
      },
      resources: {
        // The law's kRgb, written by every extincted draw.
        extinctionKRgb: uniformBuffer(16), // vec3f is 12 bytes; a uniform binding rounds up to 16
        leafCamera: uniformBuffer(VIEW_SLOT_COUNT * STAR_CAMERA_STRIDE_BYTES),
        aggregateCamera: uniformBuffer(VIEW_SLOT_COUNT * STAR_CAMERA_STRIDE_BYTES),
        leafStream: uniformBuffer(CUT_STREAM_BYTES),
        aggregateStream: uniformBuffer(CUT_STREAM_BYTES),
        sources: keyed((_id, args: StarCutArgs) => starSourceRecord(args)),
        captureCuts: keyed((_id, { octree, slots }: StarCutArgs) => starCutRecord(octree, slots)),
      },
    }),
  );
}
