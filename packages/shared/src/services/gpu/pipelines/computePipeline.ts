import type { ComputePipelineSpec } from '../../../@types/rendering/pipelines/ComputePipelineSpec';
import { pipelineLayout } from './pipelineLayout';
import { shaderModule } from './shaderModule';

export function computePipeline(
  device: GPUDevice,
  spec: ComputePipelineSpec,
): Promise<GPUComputePipeline> {
  return device.createComputePipelineAsync({
    label: spec.label,
    layout: pipelineLayout(device, spec.label, spec.layout),
    compute: { ...spec.compute, module: shaderModule(device, spec.compute.module) },
  });
}
