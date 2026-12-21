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

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice, type FakePass } from '../../../../helpers/gpu/fakeGpuDevice';
import { createOrbitTrailRenderer } from '../../../../../src/services/gpu/renderers/bodies/render/orbitTrailRenderer';
import { ORBIT_TRAIL_INSTANCE_FLOATS as INSTANCE_FLOATS } from '../../../../../src/services/gpu/renderers/bodies/data/orbitTrailInstanceFloats.constants';
import { ORBIT_TRAIL_INSTANCE_STRIDE as INSTANCE_STRIDE } from '../../../../../src/services/gpu/renderers/bodies/data/orbitTrailInstanceStride.constants';
import { ORBIT_TRAIL_INITIAL_TRAILS } from '../../../../../src/services/gpu/renderers/bodies/data/orbitTrailInitialTrails.constants';
import { createOrbitTrailImpostorRenderer } from '../../../../../src/services/gpu/renderers/bodies/render/orbitTrailImpostorRenderer';
import { drawOrbitTrails } from '../../../../../src/services/gpu/renderers/bodies/render/draw/drawOrbitTrails';
import { ready } from '../../../../../src/services/gpu/ready';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../../src/services/gpu/renderers/bodies/render/uniforms/trailOcclusionUniforms';
import {
  MAX_ORBIT_OCCLUDERS,
  RIBBON_SEGMENTS,
} from '../../../../../src/data/bodies/orbitTrailConstants';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

// An empty per-frame occluder list — every draw below takes one.
const NO_OCCLUDERS = {
  count: 0,
  spheresKm: new Float32Array(MAX_ORBIT_OCCLUDERS * 4),
  slotsKm: Array.from({ length: 16 }, () => new Float32Array(4)),
};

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
  const renderer = createOrbitTrailRenderer(device, 'rgba16float');
  await compiled(device, ...Object.values(renderer.pipelines));
  const trails = ready(device, renderer)!;
  const newPass = (): { pass: GPURenderPassEncoder; record: FakePass } => {
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    return { pass, record: device.calls.passes.at(-1)! };
  };
  return { device, renderer, trails, newPass };
}

const argsOf = (record: FakePass, method: string) =>
  record.commands.filter((c) => c.method === method).map((c) => c.args);

describe('createOrbitTrailRenderer', () => {
  it('allocates one instance buffer on first draw, sized for the initial trails', async () => {
    const { device, trails, newPass } = await setup();
    drawOrbitTrails(newPass().pass, trails, {
      instances: new Float32Array(INSTANCE_FLOATS),
      count: 1,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });
    const buffers = device.calls.createBuffer.filter((b) => b.label === 'orbit-trail-instance-vbo');
    expect(buffers).toHaveLength(1);
    expect(buffers[0]!.size).toBe(ORBIT_TRAIL_INITIAL_TRAILS * INSTANCE_STRIDE);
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

  it('declares only the production ribbon; the overlay is its own renderer', async () => {
    const { device, renderer } = await setup();
    expect(Object.keys(renderer.pipelines)).toEqual(['ribbon']);
    const [production] = device.calls.createRenderPipelineAsync;
    expect(device.calls.createRenderPipelineAsync).toHaveLength(1);
    expect(production!.vertex.entryPoint).toBe('vsRibbon');
    expect(production!.fragment!.entryPoint).toBe('fs');
    const impostor = createOrbitTrailImpostorRenderer(device, 'rgba16float');
    await compiled(device, ...Object.values(impostor.pipelines));
    expect(device.calls.createRenderPipelineAsync.at(-1)!.fragment!.entryPoint).toBe(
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
    const { trails: renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 10;
    const instances = new Float32Array(slots * INSTANCE_FLOATS);
    const count = 7;

    drawOrbitTrails(pass, renderer, {
      instances,
      count,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });

    const calls = argsOf(record, 'draw');
    expect(calls).toHaveLength(1);
    // RIBBON_SEGMENTS * 6 verts, `count` instances, firstInstance 0.
    expect(calls[0]).toEqual([RIBBON_SEGMENTS * 6, count, 0, 0]);
  });

  it('a zero count is a whole-call no-op, including the upload', async () => {
    const { device, trails: renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 5;
    const writesBefore = device.calls.writeBuffer.length;

    drawOrbitTrails(pass, renderer, {
      instances: new Float32Array(slots * INSTANCE_FLOATS),
      count: 0,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });

    expect(record.commands).toEqual([]);
    expect(device.calls.writeBuffer).toHaveLength(writesBefore);
  });

  it('draw uploads the instances in ONE writeBuffer covering every slot, and sets the vertex buffer once', async () => {
    const { device, trails: renderer, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = 6;
    const instances = new Float32Array(slots * INSTANCE_FLOATS);

    drawOrbitTrails(pass, renderer, {
      instances,
      count: 4,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });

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
    const { device, trails: renderer, newPass } = await setup();
    const { pass } = newPass();
    const instances = new Float32Array(1 * INSTANCE_FLOATS);
    instances[18] = 1920;
    instances[19] = 1080;

    drawOrbitTrails(pass, renderer, {
      instances,
      count: 1,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });

    const occluderWords = device.calls.writeBuffer[1]!.data as Float32Array;
    const viewport = occluderWords.subarray(
      TRAIL_OCCLUSION_UNIFORMS.fields.viewportPx!.offset / 4,
      TRAIL_OCCLUSION_UNIFORMS.fields.viewportPx!.offset / 4 + 2,
    );
    expect(Array.from(viewport)).toEqual([1920, 1080]);
  });

  it('rebuilds the bind group only when the depth view identity changes', async () => {
    // Same bind-group-cache-by-view-identity pattern as the source's
    // `bindGroup` local — see its comment for why. Rebuilding every frame
    // instead would be pure per-frame garbage.
    const { device, trails: renderer, newPass } = await setup();
    const bindGroups = device.calls.createBindGroup;
    const { pass } = newPass();
    const instances = new Float32Array(2 * INSTANCE_FLOATS);
    const first = mockDepthView();
    const second = mockDepthView();

    // Nothing is built at construction: there is no depth view to build over yet.
    expect(bindGroups).toHaveLength(0);

    drawOrbitTrails(pass, renderer, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(first),
    });
    expect(bindGroups).toHaveLength(1);
    expect(bindGroups[0]!.entries).toHaveLength(2);
    expect(Array.from(bindGroups[0]!.entries)[1]!.resource).toBe(first);

    // Same view again — reuse.
    drawOrbitTrails(pass, renderer, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(first),
    });
    expect(bindGroups).toHaveLength(1);

    // A new view — one rebuild, over that view.
    drawOrbitTrails(pass, renderer, {
      instances,
      count: 2,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(second),
    });
    expect(bindGroups).toHaveLength(2);
    expect(Array.from(bindGroups[1]!.entries)[1]!.resource).toBe(second);
  });

  it('grows the instance buffer to a batch past the initial capacity and draws all of it', async () => {
    const { trails, device, newPass } = await setup();
    const { pass, record } = newPass();
    const slots = ORBIT_TRAIL_INITIAL_TRAILS + 5;
    const instances = new Float32Array(slots * INSTANCE_FLOATS);
    drawOrbitTrails(pass, trails, {
      instances,
      count: slots,
      occluders: NO_OCCLUDERS,
      depth: noDepthFrame(),
    });
    expect(argsOf(record, 'draw').at(-1)![1]).toBe(slots);
    // Every record is written, none truncated, into a buffer that holds them.
    const write = device.calls.writeBuffer.filter((w) => w.data === instances).at(-1)!;
    expect(write.size).toBe(slots * INSTANCE_FLOATS);
    expect(trails.resources.instances.current!.size).toBeGreaterThanOrEqual(
      slots * INSTANCE_STRIDE,
    );
  });

  it('the impostor overlay draws the ribbon hull only when enabled', async () => {
    // debug.overlays['orbit-trail-impostor']: the extra draw reuses the SAME
    // vertex count as the production draw — the overlay is a lens over the
    // real geometry, not an independently-derived footprint.
    const { device, trails: renderer, newPass } = await setup();
    const impostor = createOrbitTrailImpostorRenderer(device, 'rgba16float');
    await compiled(device, ...Object.values(impostor.pipelines));
    const overlay = ready(device, impostor)!;
    const instances = new Float32Array(10 * INSTANCE_FLOATS);
    const count = 7;
    const args = { instances, count, occluders: NO_OCCLUDERS, depth: noDepthFrame() };

    const off = newPass();
    drawOrbitTrails(off.pass, renderer, args);
    expect(argsOf(off.record, 'draw')).toHaveLength(1);

    const on = newPass();
    drawOrbitTrails(on.pass, renderer, { ...args, impostor: overlay });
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
    const { trails: renderer, newPass } = await setup();
    const { pass } = newPass();
    const instances = new Float32Array(4 * INSTANCE_FLOATS); // only 4 slots
    expect(() =>
      drawOrbitTrails(pass, renderer, {
        instances,
        count: 5,
        occluders: NO_OCCLUDERS,
        depth: noDepthFrame(),
      }),
    ).toThrow(); // 5 > 4
    expect(() =>
      drawOrbitTrails(pass, renderer, {
        instances,
        count: -1,
        occluders: NO_OCCLUDERS,
        depth: noDepthFrame(),
      }),
    ).toThrow(); // negative
  });
});
