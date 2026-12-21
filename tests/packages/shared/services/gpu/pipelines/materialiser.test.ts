import { describe, expect, it, vi } from 'vitest';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { pipelineReady } from '../../../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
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
  it('two equal specs built separately resolve to the one compile', () => {
    const device = fakeGpuDevice();
    const create = vi.spyOn(device, 'createRenderPipelineAsync');
    const build = () => ({
      ...specWith([LAYOUT]),
      vertex: { module: { ...SHADER }, entryPoint: 'vs' },
    });
    pipelineReady(device, build());
    pipelineReady(device, build());
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('specs that differ in a blend factor, a constant or the shader compile apart', () => {
    const device = fakeGpuDevice();
    const create = vi.spyOn(device, 'createRenderPipelineAsync');
    const target = (srcFactor: GPUBlendFactor) => ({
      format: 'rgba8unorm' as const,
      blend: {
        color: { srcFactor, dstFactor: 'one' as const },
        alpha: { srcFactor: 'one' as const, dstFactor: 'one' as const },
      },
    });
    const spec = (srcFactor: GPUBlendFactor, k: number, shader: ShaderSource) => ({
      ...specWith([LAYOUT]),
      vertex: { module: shader, entryPoint: 'vs', constants: { k } },
      fragment: { module: shader, entryPoint: 'fs', targets: [target(srcFactor)] },
    });
    pipelineReady(device, spec('one', 1, SHADER));
    pipelineReady(device, spec('src-alpha', 1, SHADER));
    pipelineReady(device, spec('one', 2, SHADER));
    pipelineReady(device, spec('one', 1, { label: 'test-shader', code: 'fn other() {}' }));
    expect(create).toHaveBeenCalledTimes(4);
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
