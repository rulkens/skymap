import { fake } from '../../../../../helpers/fake';
/**
 * texturedDiskSubsystem — unit tests for the LOD-2 per-frame planner.
 *
 * Coverage focus:
 *   - allocates an atlas slot per visible-large-enough galaxy
 *   - schedules a fetch (idempotent on in-flight keys)
 *   - emits a DiskInstance when orientation is finite (px > 24 path)
 *   - emits a ThumbnailInstance when orientation is NaN
 *   - hasFadingContent() tracks the load-fade window and NOT outstanding fetches
 *   - the atlas-eviction handler clears bitmapReadyTime
 */

import type { GalaxyCatalogId } from '../../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import { GALAXY_CATALOG_IDS } from '../../../../../../src/data/galaxyCatalog/galaxyCatalogIds';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createGalaxyAtlasSubsystem } from '../../../../../../src/layers/galaxyCatalog/thumbnailAtlas/subsystems/galaxyAtlasSubsystem';
import { createTexturedDiskSubsystem } from '../../../../../../src/layers/galaxyCatalog/disks/textured/subsystems/texturedDiskSubsystem';
import { createDiskPlannerWalk } from '../../../../../../src/layers/galaxyCatalog/lod/subsystems/diskPlannerWalk';
import { runTexturedSolo } from '../../../../../services/engine/subsystems/diskWalkHarness';
import type { GalaxyCatalog } from '../../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { OrbitCamera } from '../../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import type { HiResFamousSubsystem } from '../../../../../../src/layers/galaxyCatalog/hiResFamous/@types/HiResFamousSubsystem';
import type { FamousGalaxyMetaEntry } from '../../../../../../src/@types/loading/FamousGalaxyMetaEntry';
import { makeGalaxyCatalog } from '../../../../../fixtures/makeGalaxyCatalog';
import type { HiResFamousPerGalaxyState } from '../../../../../../src/layers/galaxyCatalog/hiResFamous/@types/HiResFamousPerGalaxyState';
import type { HiResFamousFrameOutput } from '../../../../../../src/layers/galaxyCatalog/hiResFamous/@types/HiResFamousFrameOutput';
import { galaxyRecordsOver } from '../../../../../support/galaxyRecordsOver';
import { galaxyCacheKey } from '../../../../../../src/layers/galaxyCatalog/lod/utils/galaxyCacheKey';
import { cartesianToRaDec } from '../../../../../../src/utils/math/cartesianToRaDec';

const ALL_CATALOGS: ReadonlySet<GalaxyCatalogId> = new Set(GALAXY_CATALOG_IDS);

function makeFakeDevice(): GPUDevice {
  const fakeTexture = { createView: () => ({}) as GPUTextureView };
  const queue = {
    copyExternalImageToTexture: vi.fn(),
    writeBuffer: vi.fn(),
    writeTexture: vi.fn(),
    submit: vi.fn(),
  };
  return { createTexture: vi.fn(() => fakeTexture), queue } as unknown as GPUDevice;
}

function makeFakeBitmap(): ImageBitmap {
  return { width: 128, height: 128, close: () => {} } as unknown as ImageBitmap;
}

function makeDenseCloud(count: number, ar = 0.7, pa = 45, spacing = 0.001): GalaxyCatalog {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = 10;
    positions[i * 3 + 1] = spacing * i;
    positions[i * 3 + 2] = 0;
  }
  const fill = (v: number): Float32Array => {
    const a = new Float32Array(count);
    a.fill(v);
    return a;
  };
  return makeGalaxyCatalog(count, {
    objIDs: new BigUint64Array(count),
    positions,
    magU: fill(20),
    magG: fill(20),
    magR: fill(20),
    magI: fill(20),
    magZ: fill(20),
    axisRatio: fill(ar),
    positionAngleDeg: fill(pa),
    diameterKpc: fill(50),
  });
}

/** Minimal resolved famousGalaxiesMeta covering `count` rows, distinct ids. */
function makeFamousMeta(count: number): FamousGalaxyMetaEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `famous-${i}`,
    names: [],
    description: '',
    type: '',
  }));
}

function makeCam(): OrbitCamera {
  return fake<OrbitCamera>({
    target: [10, 0, 0],
    distance: 0.05,
    yaw: 0,
    pitch: 0,
    fovYRad: (60 * Math.PI) / 180,
    aspect: 16 / 9,
    near: 0.001,
    far: 10000,
    position: [9.95, 0, 0],
  });
}

function makeInput(
  catalogs: Map<GalaxyCatalogId, GalaxyCatalog>,
  visibleCatalogs: ReadonlySet<GalaxyCatalogId> = ALL_CATALOGS,
  famousGalaxiesMeta: readonly FamousGalaxyMetaEntry[] = [],
  nowMs = 0,
  sourceOpacity: (source: GalaxyCatalogId) => number = () => 1,
) {
  const cam = makeCam();
  return {
    cam,
    records: galaxyRecordsOver(catalogs),
    visibleCatalogs,
    pxPerRad: 720 / (2 * Math.tan(cam.fovYRad / 2)),
    viewPlanes: new Float32Array(0),
    occluderCones: new Float64Array(0),
    famousGalaxiesMeta,
    nowMs,
    sourceOpacity,
  };
}

describe('createTexturedDiskSubsystem', () => {
  let device: GPUDevice;
  beforeEach(() => {
    device = makeFakeDevice();
  });

  it('emits a DiskInstance per finite-orientation galaxy once bitmap is ready', async () => {
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher,
    });
    const clouds = new Map([['sdss' as const, makeDenseCloud(2)]]);

    runTexturedSolo(walk, sys, makeInput(clouds));
    await new Promise((r) => setTimeout(r, 0));
    const out = runTexturedSolo(walk, sys, makeInput(clouds));
    expect(out.disks.length).toBe(2);
  });

  // Survey-fade regression: a disk for a source whose live opacity is 0.25
  // (mid fade-out, or a catalog toggled off) must scale `fadeAlpha` by 0.25
  // — before this fix the planner ignored source visibility entirely and the
  // textured disk stayed at full alpha through the whole fade.
  it('scales fadeAlpha by the source opacity sampled via sourceOpacity', async () => {
    async function runToSettledDisk(sourceOpacity: () => number) {
      const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
      const walk = createDiskPlannerWalk({ decimationFactor: 1 });
      const sys = createTexturedDiskSubsystem({
        device,
        atlas,
        fetcher: async () => makeFakeBitmap(),
      });
      const clouds = new Map([['sdss' as const, makeDenseCloud(1)]]);
      // Frame 1 (nowMs=0): enqueues the fetch.
      runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 0, sourceOpacity));
      await new Promise((r) => setTimeout(r, 0));
      runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 0, sourceOpacity));
      // Frame 3, well past LOAD_FADE_MS (400 ms) so loadFade saturates to 1 —
      // isolates the assertion to the sourceOpacity term.
      const out = runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 1000, sourceOpacity));
      return out.disks[0]!.fadeAlpha;
    }

    const fullOpacity = await runToSettledDisk(() => 1);
    const quarterOpacity = await runToSettledDisk(() => 0.25);

    expect(fullOpacity).toBeGreaterThan(0);
    expect(quarterOpacity).toBeCloseTo(fullOpacity * 0.25, 5);
  });

  // The walk revisits a row once per stride cycle, so a slot claimed in one window must
  // survive the next windows' requests, or every frame evicts the last one's thumbnails.
  it('keeps a slot through the stride cycle instead of handing it to the next window', () => {
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({});
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher: () => new Promise(() => {}),
    });
    const ATLAS_SLOTS = 256;
    const SPACING = 0.00001;
    const clouds = new Map([['sdss' as const, makeDenseCloud(ATLAS_SLOTS * 8, 0.7, 45, SPACING)]]);
    const [ra, dec] = cartesianToRaDec(10, 0, 0);
    const firstRowKey = galaxyCacheKey(ra, dec);

    runTexturedSolo(walk, sys, makeInput(clouds));
    expect(atlas.slots.slotOf(firstRowKey)).toBeDefined();
    runTexturedSolo(walk, sys, makeInput(clouds));

    expect(atlas.slots.slotOf(firstRowKey)).toBeDefined();
  });

  // Bug: an arrival into a sleeping app was stamped with the last drawn frame's clock and
  // looked at by one frame in 8, so the app slept again with the photo still undrawn.
  it('draws a photo that lands while the loop sleeps, then lets the loop sleep again', async () => {
    const pending: Array<(b: ImageBitmap) => void> = [];
    const fetcher = () => new Promise<ImageBitmap | null>((res) => pending.push(res));
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({});
    const sys = createTexturedDiskSubsystem({ device, atlas, fetcher });
    const clouds = new Map([['sdss' as const, makeDenseCloud(8)]]);
    const draw = (nowMs: number) =>
      runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], nowMs));

    // Nine frames: row 0 is requested, and the walk's next window is row 1.
    for (let f = 0; f < 9; f++) draw(f * 16);
    pending[0]!(makeFakeBitmap());
    await new Promise((r) => setTimeout(r, 0));

    // Ten idle seconds later the arrival wakes one frame; more follow only while voted for.
    let nowMs = 10_000;
    let out = draw(nowMs);
    for (let f = 0; f < 100 && sys.hasFadingContent(); f++) out = draw((nowMs += 16));

    expect(out.disks.map((d) => d.fadeAlpha)).toEqual([1]);
    expect(sys.hasFadingContent()).toBe(false);
  });

  // The planner's only work vote, so what it EXCLUDES is the point: an
  // outstanding fetch is not content. A fetch to an unreachable host hangs for
  // its whole 30 s deadline, and reporting that would both spin the render
  // loop and re-bake six cubemap faces per frame — see frame.settlingVote.test.ts.
  it('does not report a merely-outstanding fetch as fading content', () => {
    const pending: Array<(b: ImageBitmap | null) => void> = [];
    const fetcher = vi.fn(() => new Promise<ImageBitmap | null>((res) => pending.push(res)));
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({ device, atlas, fetcher });
    const clouds = new Map([['sdss' as const, makeDenseCloud(1)]]);

    runTexturedSolo(walk, sys, makeInput(clouds));
    expect(pending.length).toBe(1); // the fetch really is outstanding
    expect(sys.hasFadingContent()).toBe(false);
  });

  it('reports a landed bitmap as fading content only inside its load-fade window', async () => {
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher: async () => makeFakeBitmap(),
    });
    const clouds = new Map([['sdss' as const, makeDenseCloud(1)]]);

    // Frame 1 (nowMs=0) enqueues; the next frame after the bitmap lands starts its fade.
    runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 0));
    await new Promise((r) => setTimeout(r, 0));

    // Inside LOAD_FADE_MS (400 ms): content is visibly changing.
    runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 100));
    expect(sys.hasFadingContent()).toBe(true);

    // Past it, after one walk cycle: settled, nothing left to track.
    for (let f = 0; f < 8; f++) {
      runTexturedSolo(walk, sys, makeInput(clouds, undefined, [], 1000));
    }
    expect(sys.hasFadingContent()).toBe(false);
  });

  // ── Hi-res LOD fold-in ──────────────────────────────────────────────
  // The planner emits two extra fields per DiskInstance:
  // `hiResLayerIdx` (sentinel -1 = no hi-res layer assigned) and
  // `hiResCrossfadeAlpha` (smoothstep ramp 0 → 1). Non-Famous sources
  // get -1 / 0 unconditionally (defensive — the shader gates the hi-res
  // sample on `hiResLayerIdx >= 0` anyway). For Famous-source rows the
  // planner reads per-galaxy state from the optional `hiResFamous` dep
  // keyed by catalog-local index `i`.

  function makeStubHiResFamous(
    byFamousIdx: ReadonlyMap<number, HiResFamousPerGalaxyState>,
  ): HiResFamousSubsystem {
    const lastOutput: HiResFamousFrameOutput = { byFamousIdx };
    return {
      runFrame: () => lastOutput,
      get lastOutput() {
        return lastOutput;
      },
      destroy: () => {},
    };
  }

  it('with hiResFamous dep, Famous-source DiskInstance gets per-galaxy hi-res state', async () => {
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const hiResFamous = makeStubHiResFamous(
      new Map([[0, { hiResLayerIdx: 2, hiResCrossfadeAlpha: 0.7 }]]),
    );
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher,
      hiResFamous,
    });
    const clouds = new Map([['famousGalaxy' as const, makeDenseCloud(2)]]);
    const meta = makeFamousMeta(2);

    runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));
    await new Promise((r) => setTimeout(r, 0));
    const out = runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));

    // Row 0 carries the stubbed hi-res state; row 1 (missing from the
    // map) falls back to the -1 / 0 sentinel.
    expect(out.disks.length).toBe(2);
    // Planner sorts back-to-front; recover each instance via the
    // y-coordinate baked into makeDenseCloud (y = 0.001*i).
    const byIdx = new Map(out.disks.map((d) => [Math.round(d.y / 0.001), d]));
    expect(byIdx.get(0)?.hiResLayerIdx).toBe(2);
    expect(byIdx.get(0)?.hiResCrossfadeAlpha).toBeCloseTo(0.7);
    expect(byIdx.get(1)?.hiResLayerIdx).toBe(-1);
    expect(byIdx.get(1)?.hiResCrossfadeAlpha).toBe(0);
  });

  // Bug: the large picture's arrival wakes one frame, and rows took the hi-res state only
  // when the walk visited them, so 7 in 8 kept the small picture until the camera moved.
  it('shows every large picture on the one frame its arrival wakes', async () => {
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({});
    const byFamousIdx = new Map<number, HiResFamousPerGalaxyState>();
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher: async () => makeFakeBitmap(),
      hiResFamous: makeStubHiResFamous(byFamousIdx),
    });
    const clouds = new Map([['famousGalaxy' as const, makeDenseCloud(8)]]);
    const meta = makeFamousMeta(8);
    const draw = () => runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));
    for (let f = 0; f < 8; f++) draw();
    await new Promise((r) => setTimeout(r, 0));
    for (let f = 0; f < 8; f++) draw();

    for (let i = 0; i < 8; i++) {
      byFamousIdx.set(i, { hiResLayerIdx: i, hiResCrossfadeAlpha: 1 });
    }
    const layers = draw().disks.map((d) => d.hiResLayerIdx);

    expect(layers.sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('setHiResFamous swaps the planner reference used by the next frame', async () => {
    // Tier-change contract: on tier flip the engine destroys the old
    // hi-res texture + planner pair and recreates them at the new
    // layerSide. Rebuilding the entire texturedDiskSubsystem would
    // invalidate sticky disk state and load-fade timing for ALL
    // galaxies, not just famous ones — instead the subsystem exposes a
    // setter that swaps just the planner reference, so the next
    // runFrame reads the new planner's byFamousIdx.
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const initial = makeStubHiResFamous(
      new Map([[0, { hiResLayerIdx: 1, hiResCrossfadeAlpha: 0.25 }]]),
    );
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher,
      hiResFamous: initial,
    });
    const clouds = new Map([['famousGalaxy' as const, makeDenseCloud(1)]]);
    const meta = makeFamousMeta(1);
    runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));
    await new Promise((r) => setTimeout(r, 0));

    // Pre-swap: row 0 reflects the initial planner's state.
    const before = runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta)).disks;
    expect(before[0]?.hiResLayerIdx).toBe(1);
    expect(before[0]?.hiResCrossfadeAlpha).toBeCloseTo(0.25);

    // Swap the planner reference (simulates the tier-change rebuild).
    const next = makeStubHiResFamous(
      new Map([[0, { hiResLayerIdx: 6, hiResCrossfadeAlpha: 0.9 }]]),
    );
    sys.setHiResFamous(next);

    const after = runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta)).disks;
    expect(after[0]?.hiResLayerIdx).toBe(6);
    expect(after[0]?.hiResCrossfadeAlpha).toBeCloseTo(0.9);

    // setHiResFamous(undefined) detaches — emits the -1 / 0 sentinel.
    sys.setHiResFamous(undefined);
    const detached = runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta)).disks;
    expect(detached[0]?.hiResLayerIdx).toBe(-1);
    expect(detached[0]?.hiResCrossfadeAlpha).toBe(0);
  });

  it('skips fetches for already-failed keys (retry-storm guard)', async () => {
    const fetcher = vi.fn(async () => null);
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher,
    });
    const clouds = new Map([['sdss' as const, makeDenseCloud(1)]]);
    runTexturedSolo(walk, sys, makeInput(clouds));
    await new Promise((r) => setTimeout(r, 0));
    const callsBefore = fetcher.mock.calls.length;
    for (let f = 0; f < 5; f++) runTexturedSolo(walk, sys, makeInput(clouds));
    expect(fetcher.mock.calls.length).toBe(callsBefore);
  });

  // The glow is 2 x the diameter, so the photo's galaxy must be magnified to it: the
  // field is half what the 4 x diameter quad covers from Earth (the world origin).
  it('asks for half the sky field its quad covers, so the galaxy fills the glow', async () => {
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({ device, atlas, fetcher });

    // 50 kpc at 10 Mpc: a 100 kpc glow = 0.01 rad = 34.377 arcmin.
    runTexturedSolo(walk, sys, makeInput(new Map([['sdss' as const, makeDenseCloud(1)]])));
    await new Promise((r) => setTimeout(r, 0));

    expect(fetcher).toHaveBeenCalledWith(
      expect.objectContaining({ fovArcmin: expect.closeTo(34.377, 2) }),
    );
  });

  it('marks only survey photos as north-up sky pictures', async () => {
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({ device, atlas, fetcher });
    const northUp = async (source: 'sdss' | 'famousGalaxy') => {
      const input = makeInput(new Map([[source, makeDenseCloud(1)]]), undefined, makeFamousMeta(1));
      runTexturedSolo(walk, sys, input);
      await new Promise((r) => setTimeout(r, 0));
      return runTexturedSolo(walk, sys, input).disks[0]!.photoNorthUp;
    };

    expect(await northUp('sdss')).toBe(true);
    expect(await northUp('famousGalaxy')).toBe(false);
  });

  // ── famousGalaxiesMeta readiness race ──────────────────────────────
  // The meta sidecar (`famous_galaxies_meta.json`) loads async and
  // defaults to `[]` until it resolves. A Famous row visited before the
  // id has arrived must not enqueue a fetch at all — enqueueing would
  // fall through to the SDSS/DSS chain (fetchGalaxyBitmap's
  // `if (famousId)` shortcut) and memoise the wrong bitmap.

  it('fetches a Famous row with famousId once famousGalaxiesMeta has loaded for it', async () => {
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({
      device,
      atlas,
      fetcher,
    });
    const clouds = new Map([['famousGalaxy' as const, makeDenseCloud(1)]]);
    const meta: FamousGalaxyMetaEntry[] = [
      { id: 'ngc-224', names: ['Andromeda'], description: '', type: 'spiral' },
    ];

    // Frame 1: meta not loaded yet — no fetch (see the test above).
    runTexturedSolo(walk, sys, makeInput(clouds, undefined, []));
    await new Promise((r) => setTimeout(r, 0));
    expect(fetcher).not.toHaveBeenCalled();

    // Frame 2: meta has landed — the same row now enqueues with famousId.
    runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));
    await new Promise((r) => setTimeout(r, 0));

    expect(fetcher).toHaveBeenCalledWith(expect.objectContaining({ famousId: 'ngc-224' }));
  });

  // Task 13b's sky-cubemap capture roster replays this SAME `lastOutput.disks`
  // array across all 6 capture faces (`texturedDisksPass.ts`), including faces
  // that look away from the live camera's forward direction. That reuse is only
  // sound if this subsystem's admission gates never depend on VIEW DIRECTION —
  // only on `cam.position`; the walk's one direction cull is its `viewPlanes`,
  // which the galaxy planner empties while a capture band is open. This test
  // places a Famous row on the opposite side of the camera from its look target
  // (`makeCam`'s target is +x of position) and, with no planes, asserts it still
  // lands in `lastOutput.disks` — it would fail if this subsystem grew a
  // direction-dependent cull of its own.
  it('admits a Famous row behind the camera — capture-face reuse needs no direction cull', async () => {
    const fetcher = vi.fn(async () => makeFakeBitmap());
    const atlas = createGalaxyAtlasSubsystem({ device, requestRender: () => {} });
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createTexturedDiskSubsystem({ device, atlas, fetcher });

    const cam = makeCam(); // position (9.95,0,0), target (10,0,0) → forward is +x
    // f32-rounded: the catalog stores positions in a Float32Array and the disk reads them back.
    const behindX = Math.fround(cam.position[0]! - 2.0); // opposite side from the look target
    const catalog = makeGalaxyCatalog(1, {
      positions: new Float32Array([behindX, 0, 0]),
      axisRatio: new Float32Array([0.7]),
      positionAngleDeg: new Float32Array([45]),
      diameterKpc: new Float32Array([50]),
    });
    const clouds = new Map([['famousGalaxy' as const, catalog]]);
    const meta = makeFamousMeta(1);

    runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));
    await new Promise((r) => setTimeout(r, 0));
    const out = runTexturedSolo(walk, sys, makeInput(clouds, undefined, meta));

    expect(out.disks).toHaveLength(1);
    expect(out.disks[0]!.x).toBe(behindX);
  });
});
