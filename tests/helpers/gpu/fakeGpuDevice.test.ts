import { describe, expect, it } from 'vitest';
import { bindGroupLayoutSpec } from '../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { renderPipeline } from '../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { fakeGpuDevice } from './fakeGpuDevice';

const SHADER = {
  label: 'shader',
  code: '@group(0) @binding(0) var<uniform> u: vec4f; fn vs() -> vec4f { return u; }',
};
const ENTRIES = [{ binding: 0, visibility: 2, buffer: { type: 'uniform' as const } }];
const LAYOUT = bindGroupLayoutSpec('layout', ENTRIES);

const spec = (layout: (typeof LAYOUT)[]) => ({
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
});

describe('fakeGpuDevice layout-vs-WGSL check', () => {
  const withCode = (code: string, entries = ENTRIES) => ({
    ...spec([bindGroupLayoutSpec('l', entries)]),
    vertex: { module: { label: 'm', code }, entryPoint: 'vs' },
  });
  const DECLARED = '@group(0) @binding(0) var<uniform> u: vec4f;';

  it('the fake rejects a layout entry whose kind differs from the WGSL declaration', async () => {
    const code = '@group(0) @binding(0) var<storage, read> u: array<f32>; fn vs() { _ = u; }';
    await expect(renderPipeline(fakeGpuDevice(), withCode(code))).rejects.toThrow(
      /'pipe'.*@binding\(0\).*read-only-storage/,
    );
  });

  it('the fake rejects a used binding the layout omits', async () => {
    const code = `${DECLARED} @group(0) @binding(1) var<uniform> v: vec4f; fn vs() { _ = u; _ = v; }`;
    await expect(renderPipeline(fakeGpuDevice(), withCode(code))).rejects.toThrow(
      /@binding\(1\).*'v'/,
    );
  });

  it('the fake accepts a declared but unreferenced binding the layout omits', async () => {
    const code = `${DECLARED} @group(0) @binding(1) var<uniform> v: vec4f; fn vs() { _ = u; }`;
    await expect(renderPipeline(fakeGpuDevice(), withCode(code))).resolves.toBeDefined();
  });

  it('the fake accepts a layout that omits a binding only another entry point uses', async () => {
    const code = `${DECLARED} @group(0) @binding(1) var<uniform> v: vec4f;
      fn helper() { _ = u; }
      @vertex fn vs() { helper(); }
      @vertex fn other() { _ = v; }`;
    await expect(renderPipeline(fakeGpuDevice(), withCode(code))).resolves.toBeDefined();
  });
});
