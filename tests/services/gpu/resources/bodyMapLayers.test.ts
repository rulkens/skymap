/**
 * Body map layers: the two-layer rule (a setter never frees the other layer's texture), mips
 * on commit, and the bind-group cache (reused while textures are unchanged, rebuilt on a swap).
 */

import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { createBodyMapLayers } from '../../../../src/services/gpu/resources/createBodyMapLayers';
import { mapLayers } from '../../../../src/services/gpu/resources/mapLayers';
import { samplerSpec } from '../../../../src/services/gpu/resources/samplerSpec';
import { bodyMapBindGroup } from '../../../../src/services/gpu/resources/bodyMapBindGroup';
import { bodyMapView } from '../../../../src/services/gpu/resources/bodyMapView';
import { clearBodyMap } from '../../../../src/services/gpu/resources/clearBodyMap';
import { setBodyMap } from '../../../../src/services/gpu/resources/setBodyMap';
import { setBodyPlaceholderMap } from '../../../../src/services/gpu/resources/setBodyPlaceholderMap';
import { mipLevelCount } from '../../../../src/services/gpu/lib/generateMipChain';

const SPEC = mapLayers({
  maps: {
    surface: { binding: 2, placeholder: [1, 2, 3, 4] },
    clouds: { binding: 3, placeholder: [0] },
  },
  layout: {
    ...bindGroupLayoutSpec('t-bgl', [
      bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
    ]),
    order: ['uniforms', 'sampler', 'surface', 'clouds'],
    vars: {
      uniforms: { binding: 0, kind: 'uniform', type: 'U' },
      sampler: { binding: 1, kind: 'sampler', type: 'filtering' },
      surface: {
        binding: 2,
        kind: 'texture',
        viewDimension: '2d',
        sampleType: 'float',
        multisampled: false,
      },
      clouds: {
        binding: 3,
        kind: 'texture',
        viewDimension: '2d',
        sampleType: 'float',
        multisampled: false,
      },
    },
  },
  sampler: samplerSpec('t-sampler', { magFilter: 'linear' }),
});
const bitmap = (width: number, height: number) => ({ width, height }) as unknown as ImageBitmap;

function setup() {
  const device = fakeGpuDevice();
  const layers = createBodyMapLayers(device, SPEC, 'test.maps');
  const uniforms = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM });
  return { device, layers, uniforms };
}

describe('body map layers', () => {
  it('starts as one 1x1 placeholder per kind in that kind format, nothing committed', () => {
    const { device, layers } = setup();
    expect(layers.committed.size).toBe(0);
    expect(device.calls.createTexture.map((t) => [t.label, t.format])).toEqual([
      ['test.maps.placeholder.surface', 'rgba8unorm-srgb'],
      ['test.maps.placeholder.clouds', 'r8unorm'],
    ]);
  });

  it('setBodyMap commits a mipped texture and keeps the placeholder underneath', async () => {
    const { device, layers } = setup();
    const placeholder = layers.placeholders.get('surface')!;
    const destroyPlaceholder = vi.spyOn(placeholder, 'destroy');
    await setBodyMap(device, layers, 'surface', bitmap(8, 4));
    const desc = device.calls.createTexture.find((t) => t.label === 'test.maps.surface')!;
    expect(desc.mipLevelCount).toBe(mipLevelCount(8, 4));
    expect(layers.committed.has('surface')).toBe(true);
    expect(destroyPlaceholder).not.toHaveBeenCalled();
  });

  it('clearBodyMap frees only the committed map, and its placeholder binds again', async () => {
    const { device, layers } = setup();
    await setBodyMap(device, layers, 'surface', bitmap(4, 2));
    const committed = vi.spyOn(layers.committed.get('surface')!, 'destroy');
    const placeholder = layers.placeholders.get('surface')!;
    const destroyPlaceholder = vi.spyOn(placeholder, 'destroy');
    const view = vi.spyOn(placeholder, 'createView');
    clearBodyMap(layers, 'surface');
    expect(committed).toHaveBeenCalledOnce();
    expect(destroyPlaceholder).not.toHaveBeenCalled();
    bodyMapView(layers, 'surface');
    expect(view).toHaveBeenCalled();
  });

  it('setBodyPlaceholderMap swaps the placeholder and never touches a committed map', async () => {
    const { device, layers } = setup();
    await setBodyMap(device, layers, 'surface', bitmap(4, 2));
    const committed = layers.committed.get('surface')!;
    const destroyCommitted = vi.spyOn(committed, 'destroy');
    const old = layers.placeholders.get('surface')!;
    const destroyOld = vi.spyOn(old, 'destroy');
    await setBodyPlaceholderMap(device, layers, 'surface', bitmap(16, 8), {
      x: 0,
      y: 0,
      w: 4,
      h: 2,
    });
    expect(destroyOld).toHaveBeenCalledOnce();
    expect(destroyCommitted).not.toHaveBeenCalled();
    expect(layers.placeholders.get('surface')).not.toBe(old);
  });

  it('bodyMapBindGroup is reused until a setter swaps a texture, then rebuilt', async () => {
    const { device, layers, uniforms } = setup();
    const first = bodyMapBindGroup(device, layers, uniforms);
    expect(bodyMapBindGroup(device, layers, uniforms)).toBe(first);
    expect(device.calls.createBindGroup).toHaveLength(1);
    await setBodyMap(device, layers, 'clouds', bitmap(4, 2));
    const second = bodyMapBindGroup(device, layers, uniforms);
    expect(second).not.toBe(first);
    expect(bodyMapBindGroup(device, layers, uniforms)).toBe(second);
  });
});
