import { describe, it, expect } from 'vitest';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { COSMO, NEAR0 } from '../../../../../src/services/engine/frame/slabs';
import { createStructureMarkerRenderer } from '../../../../../src/layers/structure/markers/render/structureMarkerRenderer';
import type { StructureMarkerDescriptor } from '../../../../../src/layers/structure/markers/@types/StructureMarkerDescriptor';
import { CAMERA_UNIFORM_BYTES } from '../../../../../src/services/gpu/lib/cameraUniforms';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import { STRUCTURE_IDS } from '../../../../../src/data/structure/structureIds';
import { rebaseViewProj } from '../../../../../src/utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../../src/utils/math/narrowMat4';
import { structurePickCodes } from '../../../../support/layerPickCodes';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

const CODE_OF = structurePickCodes().pickCodeOf;

// Null-device pattern, mirrors labelRenderer.test.ts.
const newRenderer = async (initialCapacity?: number) => {
  const ctx = {
    device: null as unknown as GPUDevice,
    context: null as unknown as GPUCanvasContext,
    format: 'rgba16float' as GPUTextureFormat,
    canvas: null as unknown as HTMLCanvasElement,
    hdrCapable: false,
  };
  return createStructureMarkerRenderer(
    ctx,
    'rgba16float',
    COSMO,
    STRUCTURE_IDS,
    CODE_OF,
    initialCapacity,
  );
};

const ctxOf = (device: GPUDevice) => ({
  device,
  context: null as unknown as GPUCanvasContext,
  format: 'bgra8unorm' as GPUTextureFormat,
  canvas: null as unknown as HTMLCanvasElement,
  hdrCapable: false,
});

const cluster = (id: number): StructureMarkerDescriptor => ({
  // `id` is CPU-side metadata used by the selection / pick paths;
  // the renderer ignores it when packing the instance buffer, but
  // the type requires it.  Synthesize a stable per-fixture id.
  id: `test-cluster-${id}`,
  category: 'galaxy-cluster',
  worldPos: [id, 0, 0],
  radiusMpc: 2,
  haloColor: [1, 0.85, 0.4, 1],
  ringColor: [1, 0.85, 0.4, 1],
  pickable: true,
});

// `void` is a JS reserved word; use void_ to avoid a syntax error.
const void_ = (id: number): StructureMarkerDescriptor => ({
  id: `test-void-${id}`,
  category: 'void',
  worldPos: [id, 0, 0],
  radiusMpc: 5,
  haloColor: [0, 0, 0, 0], // haloAlpha = 0 per spec — no halo for voids
  ringColor: [0, 0.9, 0.9, 1],
  pickable: true,
});

const group = (id: number): StructureMarkerDescriptor => ({
  id: `test-group-${id}`,
  category: 'galaxy-group',
  worldPos: [id, 0, 0],
  radiusMpc: 1,
  haloColor: [0.5, 0.9, 0.6, 0.8], // soft green — colour irrelevant for CPU bucketing
  ringColor: [0.5, 0.9, 0.6, 1],
  pickable: true,
});

describe('StructureMarkerRenderer (CPU state)', () => {
  it('replaces (not appends) on subsequent setMarkers', async () => {
    const r = await newRenderer();
    r.setMarkers([cluster(1)], [0, 0, 0]);
    r.setMarkers([cluster(2), cluster(3)], [0, 0, 0]);
    expect(r.markerCount()).toBe(2);
  });

  it('grows past the initial capacity instead of truncating', async () => {
    // Regression: the buffer must grow to hold the full set — a fixed cap
    // drops descriptors in insertion order (clusters saturate the buffer
    // and superclusters/voids never pack).
    const r = await newRenderer(2);
    r.setMarkers([cluster(1), cluster(2), cluster(3), cluster(4), cluster(5)], [0, 0, 0]);
    expect(r.markerCount()).toBe(5);
  });

  it('counts group descriptors alongside cluster / void', async () => {
    // Regression guard: group descriptors must NOT be skipped by the
    // write-pass guard.  Feed a mix of all four marker-bearing categories
    // and assert every descriptor is counted.
    const r = await newRenderer();
    r.setMarkers([cluster(1), void_(2), group(3), group(4)], [0, 0, 0]);
    expect(r.markerCount()).toBe(4);
  });

  it('group descriptors do not affect cluster or void counts', async () => {
    // Buckets are independent: adding group markers must not bleed into
    // the cluster or void buckets (which would desync pick indices).
    const r = await newRenderer();
    r.setMarkers([cluster(1), cluster(2), void_(3), group(4), group(5), group(6)], [0, 0, 0]);
    // Total = 6; if any bucket bleed occurred markerCount would be wrong.
    expect(r.markerCount()).toBe(6);
  });
});

describe('StructureMarkerRenderer categories', () => {
  it('a renderer ignores descriptors outside its categories', async () => {
    const r = await createStructureMarkerRenderer(
      {
        device: null as unknown as GPUDevice,
        context: null as unknown as GPUCanvasContext,
        format: 'rgba16float' as GPUTextureFormat,
        canvas: null as unknown as HTMLCanvasElement,
        hdrCapable: false,
      },
      'rgba16float',
      COSMO,
      ['void'],
      CODE_OF,
    );
    r.setMarkers([cluster(1), void_(2), group(3), void_(4)], [0, 0, 0]);
    expect(r.markerCount()).toBe(2);
  });
});

describe('StructureMarkerRenderer colour target', () => {
  it('bakes the given targetFormat into the halo + ring pipelines (pick stays r32uint)', async () => {
    const device = fakeGpuDevice();
    const built = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      COSMO,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...built.pipelineSpecs, ...built.pick.pipelineSpecs);

    const formatByLabel = new Map(
      device.calls.createRenderPipelineAsync.map((p) => [
        p.label,
        Array.from(p.fragment!.targets!)[0]!.format,
      ]),
    );
    // Halo + ring write into the HDR target; the pick pipeline is the integer
    // r32uint texture and must NOT pick up the colour target format.
    expect(formatByLabel.get('structure-marker-halo-pipeline')).toBe('rgba16float');
    expect(formatByLabel.get('structure-marker-ring-pipeline')).toBe('rgba16float');
    expect(formatByLabel.get('structure-marker-ring-pick-pipeline')).toBe('r32uint');
  });

  it("builds the pick pipeline with its slab's pick depth format", async () => {
    // The NEAR0 pick pass carries depth32float; a pipeline built with the
    // COSMO format invalidates the whole pick encoder on the first pick.
    const device = fakeGpuDevice();
    const built = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      NEAR0,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...built.pipelineSpecs, ...built.pick.pipelineSpecs);
    const pick = device.calls.createRenderPipelineAsync.find(
      (p) => p.label === 'structure-marker-ring-pick-pipeline',
    );
    expect(pick?.depthStencil?.format).toBe('depth32float');
  });
});

const labelOf = (o: object) => descriptorOf<{ label?: string }>(o).label;
const renderPass = (device: GPUDevice) =>
  device
    .createCommandEncoder()
    .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);

describe('StructureMarkerRenderer pick camera', () => {
  it("pickRing uploads the caller's pick camera to its own buffer and binds it at slot 0", async () => {
    const device = fakeGpuDevice();
    const renderer = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      COSMO,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...renderer.pipelineSpecs, ...renderer.pick.pipelineSpecs);
    renderer.setMarkers([cluster(1)], [0, 0, 0]);
    device.calls.writeBuffer.length = 0;

    const viewProj = Float64Array.from({ length: 16 }, (_, i) => i + 1);
    const viewportPx: Vec2 = [1920, 1080];
    renderer.pickRing(renderPass(device), viewProj, viewportPx, 1000);

    const pickCameraDesc = device.calls.createBuffer.find(
      (d) => d.label === 'structure-marker-pick-camera',
    );
    expect(pickCameraDesc?.size).toBe(CAMERA_UNIFORM_BYTES);

    // The pick-time pose lands on pickRing's OWN buffer as the prefix —
    // never on the draw-time `structure-marker-uniforms` buffer, which still
    // holds the last VISUAL frame's pose. Regression: writing to the
    // draw-time buffer here reintroduces the stale-pose pick bug.
    const writes = device.calls.writeBuffer;
    const { buffer, offset, data } = writes.at(-1)!;
    const payload = data as Float32Array;
    expect(labelOf(buffer)).toBe('structure-marker-pick-camera');
    expect(offset).toBe(0);
    expect(payload.byteLength).toBe(CAMERA_UNIFORM_BYTES);
    expect(Array.from(payload.subarray(0, 16))).toEqual(
      Array.from(narrowMat4(rebaseViewProj(viewProj, [0, 0, 0]))),
    );
    expect(payload[16]).toBe(viewportPx[0]);
    expect(payload[17]).toBe(viewportPx[1]);
    expect(writes.some((w) => labelOf(w.buffer) === 'structure-marker-uniforms')).toBe(false);

    const commands = device.calls.passes[0]!.commands;
    const pickCameraBind = commands.findIndex(
      (c) =>
        c.method === 'setBindGroup' &&
        c.args[0] === 0 &&
        labelOf(c.args[1] as object) === 'structure-marker-pick-camera-bg',
    );
    expect(pickCameraBind).toBeGreaterThanOrEqual(0);
    const firstDraw = commands.findIndex((c) => c.method === 'draw');
    expect(firstDraw).toBeGreaterThan(pickCameraBind);
  });
});

describe('StructureMarkerRenderer instance eye', () => {
  it('setMarkers packs positions relative to the camera', async () => {
    const device = fakeGpuDevice();
    const lastWrite = () => device.calls.writeBuffer.at(-1)!.data as Float32Array;
    const renderer = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      COSMO,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...renderer.pipelineSpecs, ...renderer.pick.pipelineSpecs);
    renderer.setMarkers([{ ...cluster(1), worldPos: [100, 0, 0] }], [99.5, 0, 0]);
    const packed = lastWrite();
    expect(Array.from(packed.subarray(0, 3))).toEqual([0.5, 0, 0]);
  });

  it('setMarkers carries pickability in the lane after the ring colour', async () => {
    const device = fakeGpuDevice();
    const lastWrite = () => device.calls.writeBuffer.at(-1)!.data as Float32Array;
    const renderer = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      COSMO,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...renderer.pipelineSpecs, ...renderer.pick.pipelineSpecs);
    renderer.setMarkers([cluster(1), { ...cluster(2), pickable: false }], [0, 0, 0]);
    const packed = lastWrite();
    // Two 13-float instances: the flag is the last lane of each, and the
    // descriptor order (the pick index) is untouched.
    expect(packed[12]).toBe(1);
    expect(packed[25]).toBe(0);
    expect(packed[13]).toBe(2);
  });

  it("pickRing rebases against the eye the instances were packed with, not the pick view's", async () => {
    const device = fakeGpuDevice();
    const lastWrite = () => device.calls.writeBuffer.at(-1)!.data as Float32Array;
    const renderer = await createStructureMarkerRenderer(
      ctxOf(device),
      'rgba16float',
      COSMO,
      STRUCTURE_IDS,
      CODE_OF,
    );
    await compiled(device, ...renderer.pipelineSpecs, ...renderer.pick.pipelineSpecs);
    const eyeA: [number, number, number] = [10, 20, 30];
    renderer.setMarkers([cluster(1)], eyeA);
    device.calls.writeBuffer.length = 0;
    const vp = Float64Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : i * 0.01));
    renderer.pickRing(renderPass(device), vp, [800, 600], 1000);
    expect(Array.from(lastWrite().subarray(0, 16))).toEqual(
      Array.from(narrowMat4(rebaseViewProj(vp, eyeA))),
    );
  });
});
