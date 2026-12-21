/**
 * GalaxyPointRenderer — unit tests for the pipeline half of the point program.
 *
 * The renderer owns what exists once per pipeline: the shader modules, the
 * render pipeline (and its colour target), the per-frame `@group(0)` uniform
 * buffer, and the draw call. The per-catalog GPU resources it delegates to
 * `catalogStore` — their upload / splice / count contracts are pinned in
 * `catalogStore.test.ts`, not here. What remains here is the
 * pipeline descriptor, the composed `draw()`, and the composed teardown
 * (which must reach through the store as well as its own uniform buffer).
 *
 * ### Why a fake `GPUDevice`
 *
 * `createGalaxyPointRenderer`'s constructor calls real WebGPU APIs, so the
 * suite runs on `fakeGpuDevice()`: buffers hold no VRAM, and its pass encoders
 * reject a bind group whose layout doesn't fit the bound pipeline. Pixel-level
 * assertions need a real browser harness.
 */

import { SOURCE_IDS } from '../../../../../src/data/sourceIds';
import { describe, it, expect } from 'vitest';
import { createGalaxyPointRenderer } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/galaxyPointRenderer';
import type { BuildRunner } from '../../../../../src/layers/galaxyCatalog/pointSprites/@types/BuildRunner';
import { VIEW_SLOT_COUNT } from '../../../../../src/utils/gpu/createViewSlotUniformRing';
import { buildPointInterleavedBuffer } from '../../../../../src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer';
import type { GalaxyCatalog } from '../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { GalaxyCatalogId } from '../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import type { Mat4 } from 'wgpu-matrix';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { focusBindGroupOf } from '../../../../helpers/gpu/focusBindGroupOf';
import { makeGalaxyCatalog } from '../../../../fixtures/makeGalaxyCatalog';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

/** Stats are the record source's to compute; these suites only exercise buffers. */
const STATS = { magOffset: 0, medianAbsMag: -20.5 };

// `GPUBufferUsage` and friends come from the shared
// `tests/setup/webgpuGlobals.ts` setupFile.
//
// Production `upload()` spawns a Vite `?worker` chunk to bake off-thread, but
// `Worker` doesn't exist in Vitest's Node environment.  Every renderer below is
// therefore constructed with this runner, which routes the bake through the
// same pure function the worker would call — bit-identical behaviour without a
// structured-clone round-trip.
const testRunner: BuildRunner = async (input) => buildPointInterleavedBuffer(input);
const PICK_CODE_OF = (source: GalaxyCatalogId): number => SOURCE_IDS.indexOf(source) + 40;

// ─── Test helpers ─────────────────────────────────────────────────────────────

/**
 * Build a minimal `GalaxyCatalog` with `count` points. All photometry arrays are
 * filled with safe defaults (zeros) — neither the upload path nor the draw
 * path inspects their values here, only their lengths.
 */
function makeCloud(count: number): GalaxyCatalog {
  return makeGalaxyCatalog(count, {
    objIDs: new BigUint64Array(count),
    // Fill with the 30 kpc project default so apparent-size logic never
    // divides by zero.
    diameterKpc: new Float32Array(count).fill(30),
  });
}

function renderPass(device: ReturnType<typeof fakeGpuDevice>): GPURenderPassEncoder {
  return device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

// ─── GalaxyPointRenderer.destroy() ─────────────────────────────────────────────────
//
// GalaxyPointRenderer owns the app's largest GPU allocations (via the store: the
// per-source vertex buffers ~14 MB each plus per-source fade + source uniform
// buffers; and directly: its own per-frame uniform buffer).  WebGPU buffers
// don't release via JS GC alone — `GPUBuffer.destroy()` is mandatory.  These
// tests assert that `GalaxyPointRenderer.destroy()` fires destroy on every owned
// buffer across BOTH halves of the composition and clears the store's map, so
// the engine.ts teardown chain plateaus browser GPU memory across HMR /
// StrictMode remount cycles instead of climbing.
//
// We extend the stub device with a *tracking* buffer factory: every
// `createBuffer` call returns a fresh stub whose `destroy()` increments a
// counter we can assert against.  Because the renderer hands its own device to
// the store, the tracking factory observes the store's allocations too — three
// buffers per upload (vertex buffer, FadeUniforms 16-byte uniform,
// SourceUniforms 16-byte uniform) plus the renderer's own uniform buffer
// up-front.  We can therefore predict the exact destroy fan-out for any given
// upload sequence.

/** A fake device whose buffers count their `destroy()` calls and are collected in `createdBuffers`. */
type TrackedBuffer = GPUBuffer & { destroyCount: number };
function makeDestroyTrackingDevice(createdBuffers: TrackedBuffer[]) {
  const device = fakeGpuDevice();
  const create = device.createBuffer.bind(device);
  device.createBuffer = (desc) => {
    const buf = create(desc) as TrackedBuffer;
    buf.destroyCount = 0;
    buf.destroy = () => void (buf.destroyCount += 1);
    createdBuffers.push(buf);
    return buf;
  };
  return device;
}

describe('GalaxyPointRenderer.destroy', () => {
  it('releases each per-source buffer + fade ring', async () => {
    const buffers: TrackedBuffer[] = [];
    const device = makeDestroyTrackingDevice(buffers);
    const renderer = await createGalaxyPointRenderer({
      device,
      targetFormat: 'rgba16float',
      pickCodeOf: PICK_CODE_OF,
      buildRunner: testRunner,
    });
    await compiled(device, ...renderer.pipelineSpecs);
    // Constructor allocates the renderer's own per-view-slot uniform ring
    // (the cluster-focus uniform is shared/engine-owned, not per renderer).
    expect(buffers).toHaveLength(VIEW_SLOT_COUNT);

    // upload() allocates VIEW_SLOT_COUNT + 2 more buffers per source: the
    // vertex buffer, the per-view-slot FadeUniforms ring (Task 13b), and the
    // SourceUniforms 16-byte uniform.
    const perUpload = VIEW_SLOT_COUNT + 2;
    await renderer.upload('sdss', makeCloud(2), STATS);
    expect(buffers).toHaveLength(VIEW_SLOT_COUNT + perUpload);

    await renderer.upload('2mrs', makeCloud(3), STATS);
    expect(buffers).toHaveLength(VIEW_SLOT_COUNT + 2 * perUpload);

    // Sanity: every tracked buffer starts at 0 destroys.
    for (const b of buffers) expect(b.destroyCount).toBe(0);

    renderer.destroy();

    // Every buffer (renderer's ring + 2 sources × {vertex, fade ring,
    // source}) should be destroyed exactly once.
    for (const b of buffers) expect(b.destroyCount).toBe(1);
  });

  it('clears the galaxyCatalogs map', async () => {
    const device = fakeGpuDevice();
    const renderer = await createGalaxyPointRenderer({
      device,
      targetFormat: 'rgba16float',
      pickCodeOf: PICK_CODE_OF,
      buildRunner: testRunner,
    });
    await compiled(device, ...renderer.pipelineSpecs);
    await renderer.upload('sdss', makeCloud(2), STATS);
    await renderer.upload('2mrs', makeCloud(3), STATS);
    expect(Array.from(renderer.loadedSources())).toHaveLength(2);

    renderer.destroy();

    expect(Array.from(renderer.loadedSources())).toHaveLength(0);
  });
});

describe('GalaxyPointRenderer.draw — GalaxyPointDrawSettings shape', () => {
  it('skips a source whose resolved fade opacity is exactly 0', async () => {
    // Alpha-0 instances into the additive target are pure GPU cost for zero
    // contribution, so the per-source loop drops the draw call entirely when
    // the fadeOpacityOf callback resolves to exactly 0 (a fade reaches 0
    // continuously before the skip engages, so no pop is possible).
    const device = fakeGpuDevice();
    const renderer = await createGalaxyPointRenderer({
      device,
      targetFormat: 'bgra8unorm',
      pickCodeOf: PICK_CODE_OF,
      buildRunner: testRunner,
    });
    await compiled(device, ...renderer.pipelineSpecs);
    await renderer.upload('sdss', makeCloud(10), STATS);
    await renderer.upload('glade', makeCloud(10), STATS);

    const pass = renderPass(device);

    renderer.draw(pass, new Float32Array(16) as unknown as Mat4, [800, 600], {
      pointSizePx: 1,
      brightness: 1,
      selectedPacked: 0xffffffff >>> 0,
      camPosWorld: [0, 0, 0],
      pxPerRad: 1,
      provenance: {
        orientation: { highlight: false, filter: 'all' },
        size: { highlight: false, filter: 'all' },
      },
      biasMode: 0,
      absMagLimit: 0,
      depthFadeEnabled: false,
      sbScale: 8,
      sbMax: 30,
      falloffStrength: 0.8,
      pxFadeStart: 0,
      pxFadeEnd: 0,
      focusBindGroup: focusBindGroupOf(device),
      // SDSS fully faded → skipped; GLADE at partial opacity → drawn.
      fadeOpacityOf: (source) => (source === 'sdss' ? 0 : 0.5),
      viewSlot: 0,
    });

    // Exactly one instanced draw fired (GLADE's 10 instances); SDSS's was
    // dropped by the skip, not merely drawn at alpha 0.
    const draws = device.calls.passes[0]!.commands.filter((c) => c.method === 'draw');
    expect(draws.map((c) => c.args[1])).toEqual([10]);
  });
});

describe('GalaxyPointRenderer.draw — viewSlot (Task 13b)', () => {
  it('two draw() calls with different viewSlot land their @group(0) uniform and fade writes in different buffers', async () => {
    const buffers: TrackedBuffer[] = [];
    const device = makeDestroyTrackingDevice(buffers);
    const renderer = await createGalaxyPointRenderer({
      device,
      targetFormat: 'rgba16float',
      pickCodeOf: PICK_CODE_OF,
      buildRunner: testRunner,
    });
    await compiled(device, ...renderer.pipelineSpecs);
    await renderer.upload('sdss', makeCloud(2), STATS);

    const pass = renderPass(device);

    const settings = (viewSlot: number) => ({
      pointSizePx: 1,
      brightness: 1,
      selectedPacked: 0xffffffff >>> 0,
      camPosWorld: [0, 0, 0] as const,
      pxPerRad: 1,
      provenance: {
        orientation: { highlight: false, filter: 'all' as const },
        size: { highlight: false, filter: 'all' as const },
      },
      biasMode: 0,
      absMagLimit: 0,
      depthFadeEnabled: false,
      sbScale: 8,
      sbMax: 30,
      falloffStrength: 0.8,
      pxFadeStart: 0,
      pxFadeEnd: 0,
      focusBindGroup: focusBindGroupOf(device),
      fadeOpacityOf: () => 1,
      viewSlot,
    });

    // A sky-cubemap capture sweep: two `draw()` calls (different faces) in
    // the same frame, both before one `submit()`.
    renderer.draw(pass, new Float32Array(16) as unknown as Mat4, [256, 256], settings(1));
    renderer.draw(pass, new Float32Array(16) as unknown as Mat4, [256, 256], settings(2));

    // The @group(0) per-frame uniform and the @group(1) per-catalog fade
    // each resolve to a DIFFERENT physical bind group per view slot — slot
    // 2's write can never land in slot 1's buffer (the writeBuffer/submit
    // race this ring closes; docs/RENDERER.md landmine #1).
    const bindGroupsAt = (index: number) =>
      device.calls.passes[0]!.commands.filter(
        (c) => c.method === 'setBindGroup' && c.args[0] === index,
      ).map((c) => c.args[1]);
    expect(bindGroupsAt(0)[0]).not.toBe(bindGroupsAt(0)[1]);
    expect(bindGroupsAt(1)[0]).not.toBe(bindGroupsAt(1)[1]);
  });
});
