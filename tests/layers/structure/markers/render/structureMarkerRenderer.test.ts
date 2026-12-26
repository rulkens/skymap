import { describe, it, expect } from 'vitest';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { COSMO, NEAR0 } from '../../../../../src/services/engine/frame/slabs';
import { createStructureMarkerBatch } from '../../../../../src/layers/structure/markers/utils/createStructureMarkerBatch';
import { createStructureMarkerRenderer } from '../../../../../src/layers/structure/markers/render/structureMarkerRenderer';
import { drawStructureMarkers } from '../../../../../src/layers/structure/markers/render/draw/drawStructureMarkers';
import { drawStructureMarkerPick } from '../../../../../src/layers/structure/markers/render/draw/drawStructureMarkerPick';
import type { StructureMarkerDescriptor } from '../../../../../src/layers/structure/markers/@types/StructureMarkerDescriptor';
import type { StructureId } from '../../../../../src/@types/data/structure/StructureId';
import VERTEX from '../../../../../src/services/gpu/shaders/selectionRing/vertex.wesl?static';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { STRUCTURE_IDS } from '../../../../../src/data/structure/structureIds';
import { rebaseViewProj } from '../../../../../src/utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../../src/utils/math/narrowMat4';
import { structurePickCodes } from '../../../../support/layerPickCodes';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';

// The generated struct size: the one place the camera prefix's byte count lives.
const CAMERA_BYTES = VERTEX.structs.CameraUniforms.uniform.size;

const CODE_OF = structurePickCodes().pickCodeOf;
const IDENTITY = Float64Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : 0));

/** A real renderer on the fake device, its specs landed; `draw` uploads a marker set. */
async function build(
  slab: typeof COSMO | typeof NEAR0 = COSMO,
  categories: readonly StructureId[] = STRUCTURE_IDS,
) {
  const device = fakeGpuDevice();
  const batch = createStructureMarkerBatch(categories);
  const renderer = createStructureMarkerRenderer(device, {
    targetFormat: 'rgba16float',
    slab,
    codeOf: CODE_OF,
  });
  await compiled(device, ...Object.values(renderer.pipelines));
  const markers = ready(device, renderer)!;
  const { pass, commands } = fakeRenderPass(device);
  const draw = (descriptors: readonly StructureMarkerDescriptor[], eye: Vec3 = [0, 0, 0]) =>
    drawStructureMarkers(pass, markers, batch, descriptors, eye, IDENTITY, [8, 8], 1000);
  const pick = (vp = IDENTITY, viewportPx: Vec2 = [8, 8]) =>
    drawStructureMarkerPick(pass, markers, batch, vp, viewportPx, 1000);
  const total = () => batch.total;
  return { device, renderer, draw, pick, total, commands };
}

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

const labelOf = (o: object) => descriptorOf<{ label?: string }>(o).label;

describe('drawStructureMarkers batching', () => {
  it('replaces (not appends) on subsequent draws', async () => {
    const { draw, total } = await build();
    draw([cluster(1)]);
    draw([cluster(2), cluster(3)]);
    expect(total()).toBe(2);
  });

  it('grows past the initial capacity instead of truncating', async () => {
    // Regression: a fixed cap drops descriptors in insertion order (clusters saturate the
    // buffer and superclusters/voids never pack).
    const { draw, total } = await build();
    draw(Array.from({ length: 200 }, (_, i) => cluster(i)));
    expect(total()).toBe(200);
  });

  it('counts every marker-bearing category, each in its own run', async () => {
    const { draw, total, commands } = await build();
    draw([cluster(1), cluster(2), void_(3), group(4), group(5), group(6)]);
    expect(total()).toBe(6);
    // Halo then ring, one draw per non-empty category (the void has no halo).
    const counts = commandsNamed(commands, 'draw').map((c) => c.args[1]);
    expect(counts.sort()).toEqual([1, 2, 2, 3, 3]);
  });

  it('a renderer ignores descriptors outside its categories', async () => {
    const { draw, total } = await build(COSMO, ['void']);
    draw([cluster(1), void_(2), group(3), void_(4)]);
    expect(total()).toBe(2);
  });

  it('skips the void halo but not its ring', async () => {
    const { draw, commands } = await build(COSMO, ['void']);
    draw([void_(1)]);
    expect(commandsNamed(commands, 'draw')).toHaveLength(1);
  });

  it('packs positions relative to the camera, and the pickable lane after the ring colour', async () => {
    const { device, draw } = await build();
    draw(
      [
        { ...cluster(1), worldPos: [100, 0, 0] },
        { ...cluster(2), pickable: false },
      ],
      [99.5, 0, 0],
    );
    const upload = device.calls.writeBuffer.find(
      (w) => labelOf(w.buffer) === 'structureMarkers.instances',
    )!;
    const packed = new Float32Array(
      (upload.data as Float32Array).buffer,
      (upload.data as Float32Array).byteOffset,
    );
    expect(Array.from(packed.subarray(0, 3))).toEqual([0.5, 0, 0]);
    // Two 13-float instances: the flag is the last lane of each; descriptor order is the pick index.
    expect(packed[12]).toBe(1);
    expect(packed[25]).toBe(0);
    expect(packed[13]).toBe(-97.5);
  });
});

describe('structure marker pipelines', () => {
  it('bakes the target format into the halo + ring pipelines; pick stays r32uint', async () => {
    const { device } = await build();
    const formatByLabel = new Map(
      device.calls.createRenderPipelineAsync.map((p) => [
        p.label,
        Array.from(p.fragment!.targets!)[0]!.format,
      ]),
    );
    expect(formatByLabel.get('structure-marker-halo-pipeline')).toBe('rgba16float');
    expect(formatByLabel.get('structure-marker-ring-pipeline')).toBe('rgba16float');
    expect(formatByLabel.get('structure-marker-ring-pick-pipeline')).toBe('r32uint');
  });

  it("builds the pick pipeline with its slab's pick depth format", async () => {
    // The NEAR0 pick pass carries depth32float; a COSMO-format pipeline invalidates the encoder.
    const { device } = await build(NEAR0);
    const pick = device.calls.createRenderPipelineAsync.find(
      (p) => p.label === 'structure-marker-ring-pick-pipeline',
    );
    expect(pick?.depthStencil?.format).toBe('depth32float');
  });

  it('writes each category its pick code into its own source buffer', async () => {
    const { device } = await build();
    const code = (id: string) => {
      const w = device.calls.writeBuffer.find(
        (x) => labelOf(x.buffer) === `structureMarkers.source-${id}`,
      )!;
      return new Uint32Array(w.bytes!.buffer, 0, 1)[0];
    };
    for (const id of STRUCTURE_IDS) expect(code(id)).toBe(CODE_OF(id));
  });
});

describe('drawStructureMarkerPick', () => {
  it("uploads the caller's pick camera to its own buffer and binds it at slot 0", async () => {
    const { device, draw, pick, commands } = await build();
    draw([cluster(1)]);
    device.calls.writeBuffer.length = 0;

    const viewProj = Float64Array.from({ length: 16 }, (_, i) => i + 1);
    pick(viewProj, [1920, 1080]);

    const pickCameraDesc = device.calls.createBuffer.find(
      (d) => d.label === 'structureMarkers.pickCamera',
    );
    expect(pickCameraDesc?.size).toBe(CAMERA_BYTES);

    // Regression: writing to the draw-time buffer reintroduces the stale-pose pick bug.
    const writes = device.calls.writeBuffer;
    const { buffer, data } = writes.at(-1)!;
    const payload = data as Float32Array;
    expect(labelOf(buffer)).toBe('structureMarkers.pickCamera');
    expect(payload.byteLength).toBe(CAMERA_BYTES);
    expect(Array.from(payload.subarray(0, 16))).toEqual(
      Array.from(narrowMat4(rebaseViewProj(viewProj, [0, 0, 0]))),
    );
    expect(Array.from(payload.subarray(16, 18))).toEqual([1920, 1080]);
    expect(writes.some((w) => labelOf(w.buffer) === 'structureMarkers.camera')).toBe(false);
    expect(commandsNamed(commands, 'draw').length).toBeGreaterThan(0);
  });

  it("rebases against the eye the instances were packed with, not the pick view's", async () => {
    const { device, draw, pick } = await build();
    const eyeA: Vec3 = [10, 20, 30];
    draw([cluster(1)], eyeA);
    device.calls.writeBuffer.length = 0;
    const vp = Float64Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : i * 0.01));
    pick(vp, [800, 600]);
    const last = device.calls.writeBuffer.at(-1)!.data as Float32Array;
    expect(Array.from(last.subarray(0, 16))).toEqual(
      Array.from(narrowMat4(rebaseViewProj(vp, eyeA))),
    );
  });

  it('stamps nothing before any marker was uploaded', async () => {
    const { pick, commands } = await build();
    pick();
    expect(commandsNamed(commands, 'draw')).toHaveLength(0);
  });
});
