import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';
import type { TexturedDiskPipelineOptions } from '../@types/TexturedDiskPipelineOptions';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';
import { scratch } from '../../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { VIEW_SLOT_COUNT } from '../../../../../data/rendering/viewSlotCount.constants';
import { vertexBuffer } from '../../../../../services/gpu/resources/vertexBuffer';
import { TEXTURED_DISK_MAX_INSTANCES } from '../data/texturedDiskMaxInstances.constants';
import { TEXTURED_DISK_VERTEX_LAYOUT } from './layouts/texturedDiskVertexLayout';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from './uniforms/texturedDiskUniforms';
import { texturedDiskPipeline } from './pipelines/texturedDiskPipeline';
import { TEXTURED_DISK_SAMPLER } from './samplers/texturedDiskSampler';

/**
 * texturedDiskRenderer: oriented 3D galaxy disks, one instanced quad each. The corners are
 * tilted in world space (face-on by default, rotated by the position angle, inclined by
 * cos(i) = axisRatio) and then projected, which a screen-aligned billboard cannot do.
 * Per instance, 4 x vec4 (`TEXTURED_DISK_VERTEX_LAYOUT`): posSize, uvRect, (axisRatio, PA, fadeAlpha, _),
 * and the hi-res LOD tuple (layer index, crossfade, nucleus offset xy). The atlas and the hi-res
 * array arrive late through `bindTexturedDiskAtlas` / `bindTexturedDiskHiRes`; drawing waits for both.
 */
export function createTexturedDiskRenderer(
  device: GPUDevice,
  opts: TexturedDiskPipelineOptions,
): TexturedDiskRenderer {
  const bytes = TEXTURED_DISK_UNIFORM_LAYOUT.size;
  const column = scratch({ floats: TEXTURED_DISK_MAX_INSTANCES * 4 });
  return createRenderer(
    device,
    rendererDef({
      label: 'texturedDisks',
      pipelines: { disk: texturedDiskPipeline(opts) },
      resources: {
        // One buffer per view slot: the sky-capture sweep's draws (one per face, one submit) each
        // carry their own camera. The instance buffer needs no ring, every draw re-uploads the
        // same disks (computed once per frame, upstream of the sweep).
        uniforms: uniformBuffer(bytes, { slots: VIEW_SLOT_COUNT }),
        instances: vertexBuffer(
          TEXTURED_DISK_MAX_INSTANCES * TEXTURED_DISK_VERTEX_LAYOUT.arrayStride,
        ),
        // One vec4 column per vertex field, packed by `drawTexturedDisks` then uploaded each draw.
        posSize: column,
        uvRect: column,
        orient: column,
        hiRes: column,
        atlasSampler: samplerSpec('disk-sampler', TEXTURED_DISK_SAMPLER),
        hiResSampler: samplerSpec('disk-hires-sampler', TEXTURED_DISK_SAMPLER),
      },
    }),
  );
}
