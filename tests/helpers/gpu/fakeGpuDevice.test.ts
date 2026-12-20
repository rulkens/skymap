import { describe, expect, it } from 'vitest';
import { bindGroupLayoutSpec } from '../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { renderPipeline } from '../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { bindGroupLayout } from '../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { fakeGpuDevice } from './fakeGpuDevice';

const SHADER = { label: 'shader', code: 'fn main() {}' };
const ENTRIES = [{ binding: 0, visibility: 2, buffer: { type: 'uniform' as const } }];
const LAYOUT = bindGroupLayoutSpec('layout', ENTRIES);

const spec = (layout: 'auto' | (typeof LAYOUT)[]) => ({
  label: 'pipe',
  layout,
  vertex: { module: SHADER, entryPoint: 'vs' },
});

function bindGroupOf(device: GPUDevice, layout: GPUBindGroupLayout, label: string) {
  return device.createBindGroup({ label, layout, entries: [] });
}

function pass(device: GPUDevice, pipeline: GPURenderPipeline) {
  const p = device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
  p.setPipeline(pipeline);
  return p;
}

describe('fakeGpuDevice setBindGroup', () => {
  it("accepts a bind group from an equal-entries copy of the pipeline's layout", async () => {
    const device = fakeGpuDevice();
    const pipeline = await renderPipeline(device, spec([LAYOUT]));
    const copy = device.createBindGroupLayout({ label: 'copy', entries: [...ENTRIES] });
    expect(() =>
      pass(device, pipeline).setBindGroup(0, bindGroupOf(device, copy, 'bg')),
    ).not.toThrow();
  });

  it('throws on drifted entries', async () => {
    const device = fakeGpuDevice();
    const pipeline = await renderPipeline(device, spec([LAYOUT]));
    const drifted = device.createBindGroupLayout({
      label: 'drifted',
      entries: [{ ...ENTRIES[0]!, visibility: 1 }],
    });
    expect(() =>
      pass(device, pipeline).setBindGroup(0, bindGroupOf(device, drifted, 'bg')),
    ).toThrow(/'bg'.*'pipe'.*'layout'/);
  });

  it("throws when an 'auto' pipeline gets a bind group built from an explicit layout", async () => {
    const device = fakeGpuDevice();
    const pipeline = await renderPipeline(device, spec('auto'));
    const explicit = bindGroupLayout(device, LAYOUT);
    expect(() =>
      pass(device, pipeline).setBindGroup(0, bindGroupOf(device, explicit, 'bg')),
    ).toThrow(/auto/);
  });

  it("accepts an 'auto' pipeline's own getBindGroupLayout", async () => {
    const device = fakeGpuDevice();
    const pipeline = await renderPipeline(device, spec('auto'));
    const own = pipeline.getBindGroupLayout(0);
    expect(() =>
      pass(device, pipeline).setBindGroup(0, bindGroupOf(device, own, 'bg')),
    ).not.toThrow();
  });
});
