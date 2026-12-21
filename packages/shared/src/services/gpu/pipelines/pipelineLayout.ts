import type { PipelineLayoutSpec } from '../../../@types/rendering/pipelines/PipelineLayoutSpec';
import { bindGroupLayout } from './bindGroupLayout';

export function pipelineLayout(
  device: GPUDevice,
  label: string,
  spec: PipelineLayoutSpec,
): GPUPipelineLayout {
  return device.createPipelineLayout({
    label: label + '-layout',
    bindGroupLayouts: spec.map((l) => bindGroupLayout(device, l)),
  });
}
