/**
 * planetRenderer construction + structural tests. Pins the `Renderer` contract,
 * the `draw(pass, bodyId, instance)` arity, per-body instancing (one `writeBuffer` into THAT body's own
 * buffer + one `drawIndexed(indexCount, 1)`) and the opaque foreground pipeline profile.
 *
 * The two silent failures are cross-file contracts with no compiler check: the vertex-attribute layout
 * drifting from the `@location` declarations in the linked WESL, and an `entryPoint` naming a function
 * the shader no longer declares. Both fail only when a browser builds the pipeline.
 */

import { describe, it, expect, vi } from 'vitest';
import { createPlanetRenderer } from '../../../../../src/layers/body/spheres/render/planetRenderer';
import {
  INSTANCE_FLOATS,
  INSTANCE_STRIDE,
} from '../../../../../src/layers/body/spheres/render/planetPipelines';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';

describe('createPlanetRenderer', () => {
  it('allocates the geometry buffers but no instance buffer at construction', async () => {
    // Position + index geometry is fixed-size and allocated eagerly; the instance buffer is deferred
    // to the first draw, since it has nothing to size against until a caller says how many planets.
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const buffers = device.calls.createBuffer;
    expect(buffers.find((b) => b.label === 'planet-position-vbo')).toBeDefined();
    expect(buffers.find((b) => b.label === 'planet-index-ibo')).toBeDefined();
    expect(buffers.find((b) => b.label?.startsWith('planet-instance-vbo'))).toBeUndefined();
  });

  it('draw is callable with (pass, bodyId, instance) and records ONE indexed draw', async () => {
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );

    const { pass, commands } = fakeRenderPass(device);
    const instance = new Float32Array(INSTANCE_FLOATS);
    expect(() => renderer.draw(pass, asSceneBodyId('jupiter'), instance)).not.toThrow();
    const draws = commandsNamed(commands, 'drawIndexed');
    expect(draws).toHaveLength(1);
    expect(draws[0]!.args[1]).toBe(1);
  });

  it('draw does exactly one writeBuffer of the caller`s record, all 28 float elements', async () => {
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const { pass, commands } = fakeRenderPass(device);
    const instance = new Float32Array(INSTANCE_FLOATS);

    const writeMock = vi.spyOn(device.queue, 'writeBuffer'); // spied after construction: no geometry uploads
    renderer.draw(pass, asSceneBodyId('mars'), instance);

    expect(writeMock).toHaveBeenCalledTimes(1);
    const [, byteOffset, data, dataOffset, size] = writeMock.mock.calls[0]!;
    expect(byteOffset).toBe(0);
    expect(data).toBe(instance); // the caller's array, uploaded directly
    expect(dataOffset).toBe(0);
    expect(size).toBe(INSTANCE_FLOATS);

    expect(commandsNamed(commands, 'setVertexBuffer').map((c) => c.args[0])).toEqual([0, 1]);
    expect(commandsNamed(commands, 'setBindGroup')).toHaveLength(0);
  });

  it('two different bodies drawn in one submit get DISTINCT instance buffers (no clobber)', async () => {
    // `planetsPass` calls `draw` once PER BODY-M SLAB ROW inside one encoder + submit. A single shared
    // instance buffer would let mars' writeBuffer clobber mercury's bytes before the GPU ran either draw,
    // so both rows must land in DIFFERENT buffers at DIFFERENT vertex-buffer bindings.
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const writeMock = vi.spyOn(device.queue, 'writeBuffer');
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, asSceneBodyId('mercury'), new Float32Array(INSTANCE_FLOATS));
    renderer.draw(pass, asSceneBodyId('mars'), new Float32Array(INSTANCE_FLOATS));

    const instanceVbos = commandsNamed(commands, 'setVertexBuffer')
      .filter((c) => c.args[0] === 1)
      .map((c) => c.args[1]);
    expect(instanceVbos).toHaveLength(2);
    expect(instanceVbos[0]).not.toBe(instanceVbos[1]);

    const targets = writeMock.mock.calls
      .map((c) => c[0] as { label?: string })
      .filter((buf) => buf.label?.startsWith('planet-instance-vbo'));
    expect(targets).toHaveLength(2);
    expect(targets[0]!.label).not.toBe(targets[1]!.label);
  });

  it('re-drawing the SAME body reuses its buffer, not a fresh allocation', async () => {
    const device = fakeGpuDevice();
    const renderer = await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const buffers = device.calls.createBuffer;
    const { pass } = fakeRenderPass(device);

    renderer.draw(pass, asSceneBodyId('mars'), new Float32Array(INSTANCE_FLOATS));
    renderer.draw(pass, asSceneBodyId('mars'), new Float32Array(INSTANCE_FLOATS));
    expect(buffers.filter((b) => b.label?.startsWith('planet-instance-vbo'))).toHaveLength(1);
  });

  it('bakes the opaque foreground profile — targetFormat colour target + depth state', async () => {
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const renderPipelines = device.calls.createRenderPipelineAsync;
    expect(renderPipelines).toHaveLength(1);
    const desc = renderPipelines[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toBeUndefined();
    expect(desc.depthStencil).toMatchObject({
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: 'less',
    });
    const vbs = Array.from(desc.vertex.buffers!);
    expect(vbs).toHaveLength(2);
    expect(vbs[1]!.stepMode).toBe('instance');
    expect(vbs[1]!.arrayStride).toBe(INSTANCE_STRIDE);
  });

  it('draws the proxy shell`s FAR hemisphere — cullMode front, not back', async () => {
    // The mesh is a circumscribing proxy, not the surface. Culling the FRONT
    // faces is what keeps the body on screen once the camera crosses inside the
    // 5% shell (a legal close approach); culling back faces instead makes the
    // whole body vanish at the moment of closest approach and at no other time,
    // which no other assertion here would catch.
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    expect(device.calls.createRenderPipelineAsync[0]!.primitive).toMatchObject({
      frontFace: 'ccw',
      cullMode: 'front',
    });
  });

  it('names entry points the linked WESL modules actually declare', async () => {
    // The TS `entryPoint` string and the `fn` name in the .wesl are a cross-file
    // contract with no compiler check; a rename on one side fails only when the
    // browser builds the pipeline.
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const renderPipelines = device.calls.createRenderPipelineAsync;
    const linked = device.calls.createShaderModule.map((m) => m.code).join('\n');
    const desc = renderPipelines[0]!;
    for (const entryPoint of [desc.vertex.entryPoint, desc.fragment!.entryPoint]) {
      expect(linked).toMatch(new RegExp(`fn\\s+${entryPoint!}\\s*\\(`));
    }
  });

  it('every vertex attribute is declared by the linked WESL, and the records tile the stride', async () => {
    // The layout is a byte-for-byte contract between the pipeline descriptor and the `@location` list
    // in planet/vertex.wesl: a slot added on one side alone reads garbage, showing up as a mis-lit planet,
    // not an error. So the shader must declare exactly the locations the descriptor binds, at matching
    // widths, and the instance record must tile its stride with no gap and no overlap.
    const device = fakeGpuDevice();
    await withCompiledPipelines(
      device,
      createPlanetRenderer(device, 'rgba16float', 'depth32float', false),
    );
    const renderPipelines = device.calls.createRenderPipelineAsync;
    const linked = device.calls.createShaderModule.map((m) => m.code).join('\n');

    // Only the `fn vs(...)` parameter list — the inter-stage struct carries its
    // own unrelated `@location`s.
    const params = /fn\s+vs\s*\(([\s\S]*?)\)\s*->/.exec(linked)![1]!;
    const declared = new Map<number, string>();
    for (const m of params.matchAll(/@location\((\d+)\)\s*\w+\s*:\s*(vec\d<f32>)/g)) {
      declared.set(Number(m[1]!), m[2]!);
    }

    const WGSL_TYPE: Record<string, string> = { float32x3: 'vec3<f32>', float32x4: 'vec4<f32>' };
    const BYTES: Record<string, number> = { float32x3: 12, float32x4: 16 };

    const vbs = Array.from(renderPipelines[0]!.vertex.buffers!);
    const bound = vbs.flatMap((vb) => Array.from(vb!.attributes));
    for (const attr of bound) {
      expect(declared.get(attr.shaderLocation)).toBe(WGSL_TYPE[attr.format]);
    }
    // …and nothing the shader declares goes unbound: an @location added to the
    // shader alone is the same defect from the other side.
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
    expect(instance.length * 4).toBe(INSTANCE_FLOATS); // every slot is a vec4
  });
});
