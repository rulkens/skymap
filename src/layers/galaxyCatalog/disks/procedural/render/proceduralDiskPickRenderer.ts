/**
 * proceduralDiskPickRenderer: the r32uint pick of the procedural disks. It owns a copy of the
 * instances (`drawProceduralDiskPick` packs and uploads them itself), so nothing the visual
 * draw retained can go stale, and the camera arrives with each call for the frame being picked.
 */

import type { ProceduralDiskPickRenderer } from '../@types/ProceduralDiskPickRenderer';
import type { ProceduralDiskPickPipelineOptions } from '../@types/ProceduralDiskPickPipelineOptions';
import type { ProceduralInstancesGpu } from '../@types/ProceduralInstancesGpu';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { registry } from '../../../../../services/gpu/resources/registry';
import { scratch } from '../../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { PROCEDURAL_DISK_UNIFORM_LAYOUT } from '../data/proceduralDiskUniformLayout';
import { proceduralDiskPickPipeline } from './pipelines/proceduralDiskPickPipeline';

export function createProceduralDiskPickRenderer(
  device: GPUDevice,
  opts: ProceduralDiskPickPipelineOptions,
): ProceduralDiskPickRenderer {
  const bytes = PROCEDURAL_DISK_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'procedural-disks-pick',
      specs: { pick: proceduralDiskPickPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('proceduralDisks-pick-uniforms', bytes),
        scratch: scratch('proceduralDisks-pick-uniform-scratch', () => new Float32Array(bytes / 4)),
        instances: registry<string, ProceduralInstancesGpu>('proceduralDisks-pick-instances'),
      },
    }),
  );
}
