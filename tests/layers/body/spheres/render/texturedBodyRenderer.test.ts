/**
 * texturedBodyRenderer: one pipeline shared by every textured body, per-body uniform buffers and
 * map layers (so no mid-frame uniform write can be clobbered by another body's), the linear
 * normal placeholder, and that drawTexturedBody writes the named body's buffer.
 */

import { describe, it, expect, vi } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createTexturedBodyRenderer } from '../../../../../src/layers/body/spheres/render/texturedBodyRenderer';
import { drawTexturedBody } from '../../../../../src/layers/body/spheres/render/draw/drawTexturedBody';
import { texturedBodyResourcesOf } from '../../../../../src/layers/body/spheres/utils/texturedBodyResourcesOf';
import { ready } from '../../../../../src/services/gpu/ready';

vi.mock('../../../../../src/utils/gpu/writeUniforms', () => ({ writeUniforms: vi.fn() }));

const OPTS = {
  targetFormat: 'rgba16float',
  depthFormat: 'depth32float',
  reversedZ: false,
  horizonConstants: { HORIZON_SKY: 0 },
} as const;

async function build() {
  const device = fakeGpuDevice();
  const renderer = createTexturedBodyRenderer(device, OPTS);
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, renderer };
}

describe('createTexturedBodyRenderer', () => {
  it('bakes the target and depth formats and the horizon constants into its one pipeline', async () => {
    const { device } = await build();
    const pipelines = device.calls.createRenderPipelineAsync.filter(
      (d) => d.label === 'texturedBody-pipeline',
    );
    expect(pipelines).toHaveLength(1);
    expect(Array.from(pipelines[0]!.fragment!.targets!)[0]!.format).toBe('rgba16float');
    expect(pipelines[0]!.depthStencil!.format).toBe('depth32float');
    // An unpassed override silently gives phones the 16-load horizon lookup.
    expect(pipelines[0]!.fragment!.constants).toEqual(OPTS.horizonConstants);
  });

  it('gives each body its OWN uniform buffer and map layers', () => {
    const renderer = createTexturedBodyRenderer(fakeGpuDevice(), OPTS);
    const mars = texturedBodyResourcesOf(renderer, 'mars');
    const jupiter = texturedBodyResourcesOf(renderer, 'jupiter');
    expect(mars.uniforms).not.toBe(jupiter.uniforms);
    expect(mars.maps).not.toBe(jupiter.maps);
  });

  it('makes a body`s buffer and textures on its first touch, once', () => {
    const device = fakeGpuDevice();
    const renderer = createTexturedBodyRenderer(device, OPTS);
    const bodyBuffers = () =>
      device.calls.createBuffer.filter((d) => /\.uniforms$/.test(d.label ?? ''));
    expect(bodyBuffers()).toHaveLength(0);
    expect(device.calls.createTexture).toHaveLength(0);
    texturedBodyResourcesOf(renderer, 'mars');
    texturedBodyResourcesOf(renderer, 'mars');
    expect(bodyBuffers()).toHaveLength(1);
    expect(device.calls.createTexture).toHaveLength(4);
  });

  it('declares surface, ring, normal and horizon layers, the normal one linear and flat', () => {
    const renderer = createTexturedBodyRenderer(fakeGpuDevice(), OPTS);
    const { maps } = texturedBodyResourcesOf(renderer, 'moon');
    expect([...maps.placeholders.keys()].sort()).toEqual(['horizon', 'normal', 'ring', 'surface']);
    // [128,128,255,255] in LINEAR rgba8unorm decodes to (0,0,1), the perturbNormal identity.
    expect(maps.placeholders.get('normal')!.format).toBe('rgba8unorm');
  });
});

describe('drawTexturedBody', () => {
  it('writes THAT body`s uniform buffer and records one indexed draw', async () => {
    const { device, renderer } = await build();
    const { pass, commands } = fakeRenderPass(device);
    drawTexturedBody(pass, ready(device, renderer)!, 'saturn', {} as never);
    const saturn = texturedBodyResourcesOf(renderer, 'saturn');
    expect(device.calls.writeBuffer.some((w) => w.buffer === saturn.uniforms)).toBe(true);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });
});
