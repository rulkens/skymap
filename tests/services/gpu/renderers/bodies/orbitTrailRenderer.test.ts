/**
 * orbitTrailRenderer construction + structural tests, on the fake GPUDevice.
 *
 * Vitest runs in Node without a WebGPU surface, so every `create*` call the
 * renderer issues at construction returns a plausibly-shaped stand-in. These
 * tests pin the `Renderer` contract, the 34-float / 136-byte instance
 * record (locations 1..9, the ribbon impostor's clip-basis addition at
 * 6/7/8 and the visible-arc interval at 9), the one-pipeline-one-module-
 * one-VBO construction (every orbit is CPU-clipped to its in-front-of-
 * camera arc, so there is no fallback pipeline), the single-count `draw`
 * call (`draw(pass, instances, count)`), the count guard, the grow-on-slots
 * instance buffer, and the additive depthless hdr pipeline profile.
 */

import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice, type FakePass } from '../../../../helpers/gpu/fakeGpuDevice';
import { createOrbitTrailRenderer } from '../../../../../src/services/gpu/renderers/bodies/orbitTrailRenderer';
import {
  INSTANCE_FLOATS,
  INSTANCE_STRIDE,
} from '../../../../../src/services/gpu/renderers/bodies/orbitTrailRendererPipelines';
import { OCCLUDER_VIEWPORT_OFFSET } from '../../../../../src/services/gpu/renderers/bodies/trailOcclusionUniforms';
import {
  MAX_ORBIT_OCCLUDERS,
  RIBBON_SEGMENTS,
} from '../../../../../src/data/bodies/orbitTrailConstants';
import { compilesInFlight } from '../../../../../packages/shared/src/services/gpu/pipelines/compilesInFlight';

// An empty per-frame occluder list — every draw below takes one.
const NO_OCCLUDERS = { count: 0, spheresKm: new Float32Array(MAX_ORBIT_OCCLUDERS * 4) };

function mockDepthView(): GPUTextureView {
  return {} as GPUTextureView;
}

// The sampled-depth binding every draw below takes: no body row cleared
// depth, so the pass hands a null frame alongside the far-cleared placeholder
// view (the same shape sampledDepthBinding returns in that case).
function noDepthFrame(view: GPUTextureView = mockDepthView()) {
  return { frame: null, view };
}

async function setup() {
  const device = fakeGpuDevice();
  const renderer = await createOrbitTrailRenderer(device, 'rgba16float');
  const newPass = (): { pass: GPURenderPassEncoder; record: FakePass } => {
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    return { pass, record: device.calls.passes.at(-1)! };
  };
  return { device, renderer, newPass };
}

const argsOf = (record: FakePass, method: string) =>
  record.commands.filter((c) => c.method === method).map((c) => c.args);

describe('createOrbitTrailRenderer', () => {
  it('allocates no instance buffer at construction — sizing is deferred to the first draw', async () => {
    // Unlike a fixed cap, there is nothing to size the buffer against until a
    // caller says how many slots it has. Mirrors starPointRenderer's
    // setStars: no buffer exists until the first non-empty call.
    const { device } = await setup();
    expect(
      device.calls.createBuffer.find((b) => b.label === 'orbit-trail-instance-vbo'),
    ).toBeUndefined();
    expect(INSTANCE_STRIDE).toBe(184);
    expect(INSTANCE_FLOATS).toBe(46);
  });

  it('pins the FULL instance attribute layout — ONE instance buffer, no position VBO', async () => {
    // The byte-for-byte contract with orbitTrail/io.wesl's OrbitInstance:
    // three Ginv columns at locations 1..3 (offsets 0/16/32), then
    // colour+eccentricity at location 4 (offset 48), meanAnomaly+fade+
    // viewportPx at location 5 (offset 64), and the ribbon impostor's clip-basis vec4s
    // Cc/Ac/Bc at locations 6/7/8 (offsets 80/96/112), then the CPU-clipped
    // visible arc at location 9 (offset 128). The pipeline has no
    // location-0 position buffer — geometry comes from
    // @builtin(vertex_index), so this instance buffer is the pipeline's only
    // vertex buffer. A drifted offset silently reads garbage on real
    // hardware, so every field is pinned here.
    const { device } = await setup();
    const renderPipelines = device.calls.createRenderPipelineAsync;

    const expectedAttributes = [
      { shaderLocation: 1, offset: 0, format: 'float32x4' }, // Ginv col 0
      { shaderLocation: 2, offset: 16, format: 'float32x4' }, // Ginv col 1
      { shaderLocation: 3, offset: 32, format: 'float32x4' }, // Ginv col 2
      { shaderLocation: 4, offset: 48, format: 'float32x4' }, // color + eccentricity
      { shaderLocation: 5, offset: 64, format: 'float32x4' }, // meanAnomaly + fade + viewportPx
      { shaderLocation: 6, offset: 80, format: 'float32x4' }, // clip basis centre Cc
      { shaderLocation: 7, offset: 96, format: 'float32x4' }, // clip basis semi-major Ac
      { shaderLocation: 8, offset: 112, format: 'float32x4' }, // clip basis semi-minor Bc
      { shaderLocation: 9, offset: 128, format: 'float32x2' }, // visible arc eStart, eSpan
      { shaderLocation: 10, offset: 136, format: 'float32x4' }, // eye-relative centre (km)
      { shaderLocation: 11, offset: 152, format: 'float32x4' }, // eye-relative A (km)
      { shaderLocation: 12, offset: 168, format: 'float32x4' }, // eye-relative B (km)
    ];
    const desc = renderPipelines[0]!;
    const vbs = Array.from(desc.vertex.buffers!);
    expect(vbs).toHaveLength(1);
    expect(vbs[0]!.arrayStride).toBe(INSTANCE_STRIDE);
    expect(vbs[0]!.stepMode).toBe('instance');
    expect(Array.from(vbs[0]!.attributes)).toEqual(expectedAttributes);
  });

  it('builds the production ribbon pipeline — vsRibbon + fs — and the debug one only on first use', async () => {
    const { device, renderer, newPass } = await setup();
    const [production] = device.calls.createRenderPipelineAsync;
    expect(device.calls.createRenderPipelineAsync).toHaveLength(1);
    expect(production!.vertex.entryPoint).toBe('vsRibbon');
    expect(production!.fragment!.entryPoint).toBe('fs');

    const instances = new Float32Array(INSTANCE_FLOATS);
    const args = { instances, count: 1, occluders: NO_OCCLUDERS, depth: noDepthFrame() };
    renderer.draw(newPass().pass, { ...args, showImpostor: true });
    expect(device.calls.createRenderPipelineAsync).toHaveLength(2);
    expect(device.calls.createRenderPipelineAsync[1]!.fragment!.entryPoint).toBe(
      'fsImpostorRibbon',
    );
  });

  it('bakes the additive depthless hdr profile — one/one blend, no depthStencil, cull none', async () => {
    const { device } = await setup();
    const desc = device.calls.createRenderPipelineAsync[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    // Depthless: the hdr target has no depth attachment; declaring a depth
    // format would be a validation error.
    expect(desc.depthStencil).toBeUndefined();
    // The orbital plane is viewed from both sides — never cull.
    expect(desc.primitive?.cullMode).toBe('none');
  });

  it('issues one ribbon draw for the whole count', async () => {
    const { renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 10;
    const instances = new Float32Array(slots * INSTANCE_FLOATS);
    const count = 7;

    renderer.draw(pass, { instances, count, occluders: NO_OCCLUDERS, depth: noDepthFrame() });

    const calls = argsOf(record, 'draw');
    expect(calls).toHaveLength(1);
    // RIBBON_SEGMENTS * 6 verts, `count` instances, firstInstance 0.
    expect(calls[0]).toEqual([RIBBON_SEGMENTS * 6, count, 0, 0]);
  });

  it('a zero count is a whole-call no-op, including the upload', async () => {
    const { device, renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 5;
    const writesBefore = device.calls.writeBuffer.length;

    renderer.draw(pass, {
      instances: new Float32Array(slots * INSTANCE_FLOATS),
      count: 0,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });

    expect(record.commands).toEqual([]);
    expect(device.calls.writeBuffer).toHaveLength(writesBefore);
  });

  it('draw uploads the instances in ONE writeBuffer covering every slot, and sets the vertex buffer once', async () => {
    const { device, renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 6;
    const instances = new Float32Array(slots * INSTANCE_FLOATS);

    renderer.draw(pass, { instances, count: 4, occluders: NO_OCCLUDERS, depth: noDepthFrame() });

    // One instance upload + one occluder-uniform upload, nothing per orbit.
    expect(device.calls.writeBuffer).toHaveLength(2);
    const upload = device.calls.writeBuffer[0]!;
    expect(upload.offset).toBe(0);
    expect(upload.data).toBe(instances); // the caller's array, uploaded directly

    expect(argsOf(record, 'setVertexBuffer').map((a) => a[0])).toEqual([0]);
    // The one bind group: the frame's occluder spheres plus the sampled scene
    // depth, set once per draw.
    expect(argsOf(record, 'setBindGroup').map((a) => a[0])).toEqual([0]);
  });

  it('packs the occluder uniform viewport from the instance record, not a re-derived value', async () => {
    // `occluderViewport.set(instances.subarray(18, 20))` is a hand-written
    // index into a foreign record — nothing else in this suite reads the
    // packed bytes back, so a drifted offset or a wrong slice would pass
    // silently.
    const { device, renderer, newPass } = await setup();
    const { pass } = newPass();
    const instances = new Float32Array(1 * INSTANCE_FLOATS);
    instances[18] = 1920;
    instances[19] = 1080;

    renderer.draw(pass, { instances, count: 1, occluders: NO_OCCLUDERS, depth: noDepthFrame() });

    const occluderScratch = device.calls.writeBuffer[1]!.data as ArrayBuffer;
    const viewport = new Float32Array(occluderScratch, OCCLUDER_VIEWPORT_OFFSET, 2);
    expect(Array.from(viewport)).toEqual([1920, 1080]);
  });

  it('rebuilds the bind group only when the depth view identity changes', async () => {
    // Same bind-group-cache-by-view-identity pattern as the source's
    // `bindGroup` local — see its comment for why. Rebuilding every frame
    // instead would be pure per-frame garbage.
    const { device, renderer, newPass } = await setup();
    const bindGroups = device.calls.createBindGroup;
    const { pass } = newPass();
    const instances = new Float32Array(2 * INSTANCE_FLOATS);
    const first = mockDepthView();
    const second = mockDepthView();

    // Nothing is built at construction: there is no depth view to build over yet.
    expect(bindGroups).toHaveLength(0);

    renderer.draw(pass, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(first),
    });
    expect(bindGroups).toHaveLength(1);
    expect(bindGroups[0]!.entries).toHaveLength(2);
    expect(Array.from(bindGroups[0]!.entries)[1]!.resource).toBe(first);

    // Same view again — reuse.
    renderer.draw(pass, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(first),
    });
    expect(bindGroups).toHaveLength(1);

    // A new view — one rebuild, over that view.
    renderer.draw(pass, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(second),
    });
    expect(bindGroups).toHaveLength(2);
    expect(Array.from(bindGroups[1]!.entries)[1]!.resource).toBe(second);
  });

  it('the trail buffer grows past the initial capacity, sized on total slots', async () => {
    // Regression coverage for the MAX_ORBITS = 24 defect (pre-ribbon): the
    // buffer itself has no cap — it grows to whatever slots = instances.length
    // / INSTANCE_FLOATS demands, the same grow-only-reuse pattern
    // starPointRenderer.setStars uses for its instance buffer.
    const { device, renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const buffers = device.calls.createBuffer;

    // First draw establishes an initial capacity of 3 slots.
    renderer.draw(pass, {
      instances: new Float32Array(3 * INSTANCE_FLOATS),
      count: 3,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });
    const afterFirst = buffers.filter((b) => b.label === 'orbit-trail-instance-vbo');
    expect(afterFirst).toHaveLength(1);
    expect(afterFirst[0]!.size).toBe(3 * INSTANCE_STRIDE);

    // A later draw asking for more slots than that capacity must grow the
    // buffer (a second allocation), not truncate to the first one's size.
    renderer.draw(pass, {
      instances: new Float32Array(7 * INSTANCE_FLOATS),
      count: 7,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });
    const afterSecond = buffers.filter((b) => b.label === 'orbit-trail-instance-vbo');
    expect(afterSecond).toHaveLength(2);
    expect(afterSecond[1]!.size).toBe(7 * INSTANCE_STRIDE);
    // The grown draw actually issues every instance — nothing dropped.
    expect(argsOf(record, 'draw').at(-1)![1]).toBe(7);
  });

  it('the impostor overlay draws the ribbon hull only when enabled and its pipeline is built', async () => {
    // debug.overlays['orbit-trail-impostor']: the extra draw reuses the SAME
    // vertex count as the production draw — the overlay is a lens over the
    // real geometry, not an independently-derived footprint.
    const { device, renderer, newPass } = await setup();
    const instances = new Float32Array(10 * INSTANCE_FLOATS);
    const count = 7;
    const args = { instances, count, occluders: NO_OCCLUDERS, depth: noDepthFrame() };

    const off = newPass();
    renderer.draw(off.pass, args);
    expect(argsOf(off.record, 'draw')).toHaveLength(1);

    // The first enabled frame starts the build and draws only the production ribbon.
    const pending = newPass();
    renderer.draw(pending.pass, { ...args, showImpostor: true });
    expect(argsOf(pending.record, 'draw')).toHaveLength(1);

    expect(compilesInFlight(device)).toBeGreaterThan(0);
    await vi.waitFor(() => expect(compilesInFlight(device)).toBe(0));
    const on = newPass();
    renderer.draw(on.pass, { ...args, showImpostor: true });
    expect(argsOf(on.record, 'draw')).toEqual([
      [RIBBON_SEGMENTS * 6, count, 0, 0],
      [RIBBON_SEGMENTS * 6, count, 0, 0],
    ]);
  });

  it('a count that overruns the packed array throws', async () => {
    // A count the caller's own packed array cannot back is a programming
    // error, not a runtime condition to paper over — it must throw at the
    // call site instead of reading past the array or silently drawing fewer
    // instances than asked.
    const { renderer, newPass } = await setup();
    const { pass } = newPass();
    const instances = new Float32Array(4 * INSTANCE_FLOATS); // only 4 slots
    expect(() =>
      renderer.draw(pass, { instances, count: 5, occluders: NO_OCCLUDERS, depth: noDepthFrame() }),
    ).toThrow(); // 5 > 4
    expect(() =>
      renderer.draw(pass, { instances, count: -1, occluders: NO_OCCLUDERS, depth: noDepthFrame() }),
    ).toThrow(); // negative
  });
});
