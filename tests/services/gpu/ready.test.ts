import { describe, expect, it, vi } from 'vitest';
import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { compiled, trivialPipelineSpec } from '../../helpers/gpu/trivialPipelineSpec';
import { createRenderer } from '../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../src/services/gpu/rendererDef';
import { uniformBuffer } from '../../../src/services/gpu/resources/uniformBuffer';
import { ready } from '../../../src/services/gpu/ready';
import { LOADING, NOT_BUILT, readyRecord } from '../../../src/services/gpu/readyRecord';

const specs = { main: trivialPipelineSpec('ready-main'), alt: trivialPipelineSpec('ready-alt') };

function makeRenderer(device: GPUDevice) {
  return createRenderer(
    device,
    rendererDef({ label: 'test', pipelines: specs, resources: { ubo: uniformBuffer(16) } }),
  );
}

describe('ready', () => {
  it('is null until every spec compiled, then the renderer plus its pipelines, built once', async () => {
    const device = fakeGpuDevice();
    const renderer = makeRenderer(device);
    expect(ready(device, renderer)).toBeNull();
    await compiled(device, specs.main, specs.alt);
    const view = ready(device, renderer)!;
    expect(view.pipelines.main).toBeDefined();
    expect(view.pipelines.alt).not.toBe(view.pipelines.main);
    expect(view.resources).toBe(renderer.resources);
    expect(ready(device, renderer)).toBe(view);
  });
});

describe('readyRecord', () => {
  it('is NOT_BUILT when a declared renderer is null, LOADING while one compiles', () => {
    const device = fakeGpuDevice();
    const renderer = makeRenderer(device);
    expect(readyRecord(device, { a: renderer, b: null }, {}, 'draw')).toBe(NOT_BUILT);
    expect(readyRecord(device, { a: renderer }, {}, 'draw')).toBe(LOADING);
  });

  it('hands ready views and reuses the record while the declared renderers are the same', async () => {
    const device = fakeGpuDevice();
    const owner = {};
    const renderer = makeRenderer(device);
    await compiled(device, specs.main, specs.alt);
    const first = readyRecord(device, { a: renderer }, owner, 'draw');
    expect(first).toEqual({ a: ready(device, renderer) });
    expect(readyRecord(device, { a: renderer }, owner, 'draw')).toBe(first);
    expect(readyRecord(device, { a: makeRenderer(device) }, owner, 'draw')).not.toBe(first);
  });
});

describe('a spec whose compile rejects', () => {
  it('skips the row (NOT_BUILT) instead of voting LOADING forever', async () => {
    const device = fakeGpuDevice();
    device.createRenderPipelineAsync = () => Promise.reject(new Error('bad wgsl'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const renderer = makeRenderer(device);
    expect(readyRecord(device, { a: renderer }, {}, 'draw')).toBe(LOADING);
    await Promise.allSettled([compilePipeline(device, specs.main).promise]);
    await Promise.allSettled([compilePipeline(device, specs.alt).promise]);
    expect(readyRecord(device, { a: renderer }, {}, 'draw')).toBe(NOT_BUILT);
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
