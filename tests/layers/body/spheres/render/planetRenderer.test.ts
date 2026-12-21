/**
 * planetRenderer: the opaque foreground pipeline profile, the proxy shell's front-face cull, and
 * that each planet draws from its OWN slice of the shared instance buffer, so two rows drawn in
 * one submit cannot clobber each other.
 */

import { describe, it, expect } from 'vitest';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createPlanetRenderer } from '../../../../../src/layers/body/spheres/render/planetRenderer';
import { drawPlanet } from '../../../../../src/layers/body/spheres/render/draw/drawPlanet';
import { PLANET_INSTANCE_FLOATS } from '../../../../../src/layers/body/spheres/data/planetInstanceFloats.constants';
import { PLANET_INSTANCE_STRIDE } from '../../../../../src/layers/body/spheres/data/planetInstanceStride.constants';
import { ready } from '../../../../../src/services/gpu/ready';

const OPTS = {
  targetFormat: 'rgba16float',
  depthFormat: 'depth32float',
  reversedZ: false,
} as const;

async function build() {
  const device = fakeGpuDevice();
  const renderer = createPlanetRenderer(device, OPTS);
  await compiled(device, ...Object.values(renderer.pipelines));
  return { device, renderer };
}

describe('createPlanetRenderer', () => {
  it('bakes the opaque foreground profile and the instance layout', async () => {
    const { device } = await build();
    const [desc] = device.calls.createRenderPipelineAsync;
    const target = Array.from(desc!.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toBeUndefined();
    expect(desc!.depthStencil).toMatchObject({
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: 'less',
    });
    const buffers = Array.from(desc!.vertex.buffers!);
    expect(buffers[1]!.stepMode).toBe('instance');
    expect(buffers[1]!.arrayStride).toBe(PLANET_INSTANCE_STRIDE);
  });

  // The mesh is a circumscribing proxy. Culling front faces keeps the body on screen once the
  // camera crosses inside the shell; back-face culling makes it vanish at closest approach only.
  it('draws the proxy shell`s FAR hemisphere: cullMode front', async () => {
    const { device } = await build();
    expect(device.calls.createRenderPipelineAsync[0]!.primitive).toMatchObject({
      frontFace: 'ccw',
      cullMode: 'front',
    });
  });

  it('every vertex attribute is declared by the linked WESL, and the records tile the stride', async () => {
    const { device } = await build();
    const linked = device.calls.createShaderModule.map((m) => m.code).join('\n');
    const params = /fn\s+vs\s*\(([\s\S]*?)\)\s*->/.exec(linked)![1]!;
    const declared = new Map<number, string>();
    for (const m of params.matchAll(/@location\((\d+)\)\s*\w+\s*:\s*(vec\d<f32>)/g)) {
      declared.set(Number(m[1]!), m[2]!);
    }
    const WGSL_TYPE: Record<string, string> = { float32x3: 'vec3<f32>', float32x4: 'vec4<f32>' };
    const BYTES: Record<string, number> = { float32x3: 12, float32x4: 16 };
    const vbs = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!);
    const bound = vbs.flatMap((vb) => Array.from(vb!.attributes));
    for (const attr of bound)
      expect(declared.get(attr.shaderLocation)).toBe(WGSL_TYPE[attr.format]);
    expect([...declared.keys()].sort((a, b) => a - b)).toEqual(
      bound.map((a) => a.shaderLocation).sort((a, b) => a - b),
    );
    const instance = Array.from(vbs[1]!.attributes).sort((a, b) => a.offset - b.offset);
    let cursor = 0;
    for (const attr of instance) {
      expect(attr.offset).toBe(cursor);
      cursor += BYTES[attr.format]!;
    }
    expect(cursor).toBe(vbs[1]!.arrayStride);
    expect(instance.length * 4).toBe(PLANET_INSTANCE_FLOATS);
  });
});

describe('drawPlanet', () => {
  it('uploads the caller`s record into that planet`s slice and records one indexed draw', async () => {
    const { device, renderer } = await build();
    const view = ready(device, renderer)!;
    const { pass, commands } = fakeRenderPass(device);
    drawPlanet(pass, view, 2, new Float32Array(PLANET_INSTANCE_FLOATS));
    const write = device.calls.writeBuffer.find((w) => w.buffer === renderer.resources.instances)!;
    expect(write.offset).toBe(2 * PLANET_INSTANCE_STRIDE);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
    expect(commandsNamed(commands, 'drawIndexed')[0]!.args[1]).toBe(1);
  });

  it('two planets drawn in one submit bind DISTINCT slices of the instance buffer', async () => {
    const { device, renderer } = await build();
    const view = ready(device, renderer)!;
    const { pass, commands } = fakeRenderPass(device);
    drawPlanet(pass, view, 0, new Float32Array(PLANET_INSTANCE_FLOATS));
    drawPlanet(pass, view, 1, new Float32Array(PLANET_INSTANCE_FLOATS));
    const offsets = commandsNamed(commands, 'setVertexBuffer')
      .filter((c) => c.args[0] === 1)
      .map((c) => c.args[2]);
    expect(offsets).toEqual([0, PLANET_INSTANCE_STRIDE]);
  });
});
