/**
 * proceduralDiskRenderer: 3D-oriented procedural galaxy impostors for the apparent-size band
 * 8 px and up (crossfaded against the points across 8..14 px); the shader under
 * `shaders/galaxyCatalog/proceduralDisks/` holds the look; its instance record is
 * `PROCEDURAL_DISK_VERTEX_LAYOUT`. The instance buffer grows on
 * demand instead of preallocating: there is no atlas to cap the count, and a fixed cap would clip
 * impostors mid-flythrough in a dense field. The pick is a sibling renderer, so it needs nothing
 * the visual draw retained.
 */

import { vertexBuffer } from '../../../../../services/gpu/resources/vertexBuffer';
import type { ProceduralDiskRenderer } from '../@types/ProceduralDiskRenderer';
import type { ProceduralDiskPipelineOptions } from '../@types/ProceduralDiskPipelineOptions';
import { PROCEDURAL_DISK_COLUMNS } from '../data/proceduralDiskColumns.constants';
import { PROCEDURAL_INSTANCE_MIN_CAPACITY } from '../data/proceduralInstanceMinCapacity.constants';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { scratchColumns } from '../../../../../services/gpu/resources/scratchColumns';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { PROCEDURAL_DISK_VERTEX_LAYOUT } from './layouts/proceduralDiskVertexLayout';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from './uniforms/proceduralDiskUniforms';
import { proceduralDiskPipeline } from './pipelines/proceduralDiskPipeline';

export function createProceduralDiskRenderer(
  device: GPUDevice,
  opts: ProceduralDiskPipelineOptions,
): ProceduralDiskRenderer {
  const bytes = PROCEDURAL_DISK_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'proceduralDisks',
      pipelines: { disk: proceduralDiskPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(bytes),
        instances: vertexBuffer({
          resizable: true,
          initialBytes:
            PROCEDURAL_INSTANCE_MIN_CAPACITY * PROCEDURAL_DISK_VERTEX_LAYOUT.arrayStride,
        }),
        columns: scratchColumns(PROCEDURAL_DISK_COLUMNS),
      },
    }),
  );
}
