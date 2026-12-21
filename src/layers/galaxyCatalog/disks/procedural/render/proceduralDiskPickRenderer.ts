/**
 * proceduralDiskPickRenderer: the r32uint pick of the procedural disks. It owns a copy of the
 * instances (`drawProceduralDiskPick` packs and uploads them itself), so nothing the visual
 * draw retained can go stale, and the camera arrives with each call for the frame being picked.
 */

import { vertexBuffer } from '../../../../../services/gpu/resources/vertexBuffer';
import type { ProceduralDiskPickRenderer } from '../@types/ProceduralDiskPickRenderer';
import type { ProceduralDiskPickPipelineOptions } from '../@types/ProceduralDiskPickPipelineOptions';
import { PROCEDURAL_DISK_COLUMNS } from '../data/proceduralDiskColumns.constants';
import { PROCEDURAL_INSTANCE_MIN_CAPACITY } from '../data/proceduralInstanceMinCapacity.constants';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { scratchColumns } from '../../../../../services/gpu/resources/scratchColumns';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { PROCEDURAL_DISK_VERTEX_LAYOUT } from './layouts/proceduralDiskVertexLayout';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from './uniforms/proceduralDiskUniforms';
import { proceduralDiskPickPipeline } from './pipelines/proceduralDiskPickPipeline';

export function createProceduralDiskPickRenderer(
  device: GPUDevice,
  opts: ProceduralDiskPickPipelineOptions,
): ProceduralDiskPickRenderer {
  const bytes = PROCEDURAL_DISK_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'proceduralDisksPick',
      pipelines: { pick: proceduralDiskPickPipeline(opts) },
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
