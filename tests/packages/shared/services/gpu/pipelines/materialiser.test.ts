import { describe, expect, it, vi } from 'vitest';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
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

const specWith = (layout: 'auto' | (typeof LAYOUT)[]) => ({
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

  it("'auto' layout passes through", async () => {
    const f = fakeDevice();
    await renderPipeline(f.device, specWith('auto'));
    expect(f.createRenderPipelineAsync).toHaveBeenCalledWith(
      expect.objectContaining({ layout: 'auto' }),
    );
  });

  it('one shader module per source per device', async () => {
    const f = fakeDevice();
    await renderPipeline(f.device, specWith('auto'));
    await renderPipeline(f.device, { ...specWith('auto'), label: 'q' });
    expect(f.createShaderModule).toHaveBeenCalledTimes(1);
  });
});
