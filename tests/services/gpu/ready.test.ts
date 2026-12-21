import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { compiled, trivialPipelineSpec } from '../../helpers/gpu/trivialPipelineSpec';
import type { LegacyRenderer } from '../../../src/@types/rendering/LegacyRenderer';
import { createRenderer } from '../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../src/services/gpu/rendererDef';
import { uniformBuffer } from '../../../src/services/gpu/resources/uniformBuffer';
import { ready } from '../../../src/services/gpu/ready';
import { LOADING, NOT_BUILT, readyRecord } from '../../../src/services/gpu/readyRecord';

const specs = { main: trivialPipelineSpec('ready-main'), alt: trivialPipelineSpec('ready-alt') };

function makeRenderer(device: GPUDevice) {
  return createRenderer(
    device,
    rendererDef({ label: 'test', specs, resources: { ubo: uniformBuffer('ubo', 16) } }),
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

  it('hands a legacy renderer back as itself once its pipelineSpecs compiled', async () => {
    const device = fakeGpuDevice();
    const legacy: LegacyRenderer = {
      label: 'legacy',
      pipelineSpecs: [specs.main],
      destroy() {},
    };
    expect(ready(device, legacy)).toBeNull();
    await compiled(device, specs.main);
    expect(ready(device, legacy)).toBe(legacy);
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
