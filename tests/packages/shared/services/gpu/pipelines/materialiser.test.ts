import { describe, expect, it, vi } from 'vitest';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { pipelineReady } from '../../../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { specFamily } from '../../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { renderPipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';

const LAYOUT = bindGroupLayoutSpec('test-bgl', [
  { binding: 0, visibility: 2, buffer: { type: 'uniform' } },
]);
const SHADER: ShaderSource = { label: 'test-shader', code: 'fn main() {}' };

function fakeDevice() {
  const createRenderPipelineAsync = vi.fn(async (d: object) => ({ descriptor: d }));
  const createRenderPipeline = vi.fn();
  const createShaderModule = vi.fn((d: object) => ({
    d,
    getCompilationInfo: async () => ({ messages: [] }),
  }));
  const createBindGroupLayout = vi.fn((d: object) => ({ d }));
  const createPipelineLayout = vi.fn((d: object) => ({ d }));
  const device = {
    createRenderPipelineAsync,
    createRenderPipeline,
    createShaderModule,
    createBindGroupLayout,
    createPipelineLayout,
  } as unknown as GPUDevice;
  return {
    device,
    createRenderPipelineAsync,
    createRenderPipeline,
    createShaderModule,
    createPipelineLayout,
  };
}

const specWith = (layout: (typeof LAYOUT)[]) => ({
  label: 'p',
  layout,
  vertex: { module: SHADER, entryPoint: 'vs' },
});

describe('materialiser', () => {
  it('bindGroupLayout returns one object per spec per device', () => {
    const a = fakeDevice().device;
    const b = fakeDevice().device;
    expect(bindGroupLayout(a, LAYOUT)).toBe(bindGroupLayout(a, LAYOUT));
    expect(bindGroupLayout(b, LAYOUT)).not.toBe(bindGroupLayout(a, LAYOUT));
  });

  it('renderPipeline compiles asynchronously with a layout built from the specs', async () => {
    const f = fakeDevice();
    await renderPipeline(f.device, specWith([LAYOUT]));
    expect(f.createRenderPipelineAsync).toHaveBeenCalledTimes(1);
    expect(f.createRenderPipeline).not.toHaveBeenCalled();
    expect(f.createPipelineLayout).toHaveBeenCalledWith(
      expect.objectContaining({ bindGroupLayouts: [bindGroupLayout(f.device, LAYOUT)] }),
    );
  });

  it('one shader module per source per device', async () => {
    const f = fakeDevice();
    await renderPipeline(f.device, specWith([LAYOUT]));
    await renderPipeline(f.device, { ...specWith([LAYOUT]), label: 'q' });
    expect(f.createShaderModule).toHaveBeenCalledTimes(1);
  });
});

describe('pipeline cache', () => {
  it('specFamily returns the same object for equal arguments', () => {
    const family = specFamily((format: string, reversedZ: boolean) => ({ format, reversedZ }));
    expect(family('rgba8unorm', true)).toBe(family('rgba8unorm', true));
    expect(family('rgba8unorm', true)).not.toBe(family('rgba8unorm', false));
  });

  it('pipelineReady starts one compile, is false until it lands, then true', async () => {
    const device = fakeGpuDevice();
    let land!: () => void;
    device.createRenderPipelineAsync = () =>
      new Promise<GPURenderPipeline>((resolve) => (land = () => resolve({} as GPURenderPipeline)));
    const create = vi.spyOn(device, 'createRenderPipelineAsync');
    const spec = specWith([LAYOUT]);

    expect(pipelineReady(device, spec)).toBe(false);
    expect(pipelineReady(device, spec)).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);

    land();
    await renderPipeline(device, spec);
    expect(pipelineReady(device, spec)).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('a failed compile is never retried and stays not ready', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const device = fakeGpuDevice();
    device.createRenderPipelineAsync = () => Promise.reject(new Error('bad wgsl'));
    const create = vi.spyOn(device, 'createRenderPipelineAsync');
    const spec = specWith([LAYOUT]);

    expect(pipelineReady(device, spec)).toBe(false);
    await expect(renderPipeline(device, spec)).rejects.toThrow('bad wgsl');
    expect(pipelineReady(device, spec)).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
