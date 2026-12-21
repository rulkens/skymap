/**
 * proceduralDiskRenderer: 3D-oriented procedural galaxy impostors for the apparent-size band
 * 8 px and up (crossfaded against the points across 8..14 px); the shader under
 * `shaders/galaxyCatalog/proceduralDisks/` holds the look. Per instance, 4 x vec4
 * (`quadInstanceLayout`): posSize, (axisRatio, PA, pick bits, _), (colour, crossfade,
 * procFadeOut, sbAmp), and a zeroed slot the textured sibling uses. The instance buffer grows on
 * demand instead of preallocating: there is no atlas to cap the count, and a fixed cap would clip
 * impostors mid-flythrough in a dense field. The pick is a sibling renderer, so it needs nothing
 * the visual draw retained.
 */

import type { ProceduralDiskRenderer } from '../@types/ProceduralDiskRenderer';
import type { ProceduralDiskPipelineOptions } from '../@types/ProceduralDiskPipelineOptions';
import { BYTES_PER_INSTANCE } from '../../quad/data/quadInstanceLayout';
import { PROCEDURAL_INSTANCE_MIN_CAPACITY } from '../data/proceduralInstanceMinCapacity';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../../services/gpu/resources/bufferSlot';
import { scratch } from '../../../../../services/gpu/resources/scratch';
import { scratchPool } from '../../../../../services/gpu/resources/scratchPool';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from '../data/proceduralDiskUniformLayout';
import { proceduralDiskPipeline } from './pipelines/proceduralDiskPipeline';

export function createProceduralDiskRenderer(
  device: GPUDevice,
  opts: ProceduralDiskPipelineOptions,
): ProceduralDiskRenderer {
  const bytes = PROCEDURAL_DISK_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'procedural-disks',
      specs: { disk: proceduralDiskPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('proceduralDisks-uniforms', bytes),
        scratch: scratch('proceduralDisks-uniform-scratch', { floats: bytes / 4 }),
        instances: bufferSlot(
          'proceduralDisks-instances',
          GPUBufferUsage.VERTEX,
          PROCEDURAL_INSTANCE_MIN_CAPACITY * BYTES_PER_INSTANCE,
        ),
        packed: scratchPool('proceduralDisks-instances-packed'),
      },
    }),
  );
}
