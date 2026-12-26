import type { StarPointRenderer } from '../@types/StarPointRenderer';
import type { StarPointRendererOptions } from '../@types/StarPointRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import { VIEW_SLOT_COUNT } from '../../../../data/rendering/viewSlotCount.constants';
import { STAR_POINT_CAPACITY } from '../data/starPointCapacity.constants';
import { STAR_POINT_UNIFORM_STRIDE_BYTES } from '../data/starPointUniformStrideBytes.constants';
import { STAR_POINTS_INSTANCE_LAYOUT } from './layouts/starPointsInstanceLayout';
import { starPointPipeline } from './pipelines/starPointPipeline';

/**
 * starPointRenderer: the neighbourhood's distant stars as additive point sprites in the depthless
 * HDR accumulation. A thin dedicated pipeline, not a wrap of the survey point renderer: a handful
 * of seeded stars needs none of its fade/source/focus groups, worker bake or pick packing, only
 * a 28-byte instance, one camera uniform and the shared `lib/camera` + `lib/billboard` math.
 * Positions arrive camera-relative with a rebased view-projection (the caller does both in f64),
 * so narrowing to f32 loses nothing. The instance and uniform buffers hold one block per view slot.
 */
export function createStarPointRenderer(
  device: GPUDevice,
  opts: StarPointRendererOptions,
): StarPointRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'starPoints',
      pipelines: {
        extincted: starPointPipeline({ ...opts, variant: 'extincted' }),
        plain: starPointPipeline({ ...opts, variant: 'plain' }),
      },
      resources: {
        uniforms: uniformBuffer(VIEW_SLOT_COUNT * STAR_POINT_UNIFORM_STRIDE_BYTES),
        extinctionKRgb: uniformBuffer(16), // vec3f is 12 bytes; a uniform binding rounds up to 16
        instances: vertexBuffer(
          VIEW_SLOT_COUNT * STAR_POINT_CAPACITY * STAR_POINTS_INSTANCE_LAYOUT[0].arrayStride,
        ),
        // One view's stars as interleaved records, filled by `drawStarPoints` then uploaded.
        records: scratch({
          floats: STAR_POINT_CAPACITY * (STAR_POINTS_INSTANCE_LAYOUT[0].arrayStride >> 2),
        }),
      },
    }),
  );
}
