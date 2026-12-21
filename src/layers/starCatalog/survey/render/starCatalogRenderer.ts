import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { registry } from '../../../../services/gpu/resources/registry';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { VIEW_SLOT_COUNT } from '../../../../data/rendering/viewSlotCount.constants';
import { CUT_STREAM_BYTES } from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import { starCutPipeline } from '../../octreeCut/render/pipelines/starCutPipeline';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarCatalogRendererOptions } from '../@types/StarCatalogRendererOptions';
import type { StarSourceGpu } from '../@types/StarSourceGpu';
import { STAR_CAMERA_STRIDE_BYTES } from '../data/starCameraStrideBytes.constants';
import { starCatalogPipeline } from './pipelines/starCatalogPipeline';

/**
 * starCatalogRenderer — the survey (Gaia bin) stars as additive point sprites in the depthless
 * HDR accumulation. Records are two u32 each (`packStarGpuRecords`), vertex-pulled and rebuilt
 * against their node's box. Per-catalog GPU state lives in the `sources` registry, filled by
 * `uploadStarCatalog`; the cut's kernels and both draw pipelines are specs.
 */
export function createStarCatalogRenderer(
  device: GPUDevice,
  { targetFormat }: StarCatalogRendererOptions,
): StarCatalogRenderer {
  const ring = (stream: string) =>
    uniformBuffer(
      `star-catalog-camera-uniform-${stream}`,
      VIEW_SLOT_COUNT * STAR_CAMERA_STRIDE_BYTES,
    );
  return createRenderer(
    device,
    rendererDef({
      label: 'starCatalogRenderer',
      pipelines: {
        kneed: starCatalogPipeline({
          label: 'star-catalog-kneed-pipeline',
          entryPoint: 'fs',
          targetFormat,
        }),
        linear: starCatalogPipeline({
          label: 'star-catalog-linear-pipeline',
          entryPoint: 'fsLinear',
          targetFormat,
        }),
        histogram: starCutPipeline({ entryPoint: 'histogram' }),
        pickThreshold: starCutPipeline({ entryPoint: 'pickThreshold' }),
        emit: starCutPipeline({ entryPoint: 'emit' }),
      },
      resources: {
        leafCamera: ring('leaf'),
        aggregateCamera: ring('aggregate'),
        leafStream: uniformBuffer('star-cut-stream-leaf', CUT_STREAM_BYTES),
        aggregateStream: uniformBuffer('star-cut-stream-aggregate', CUT_STREAM_BYTES),
        sources: registry<StarCatalogId, StarSourceGpu>('star-catalog-sources'),
      },
    }),
  );
}
