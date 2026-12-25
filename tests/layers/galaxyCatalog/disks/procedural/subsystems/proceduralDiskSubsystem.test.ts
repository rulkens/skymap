/**
 * proceduralDiskSubsystem — unit tests for the LOD-1 per-frame planner body.
 *
 * The subsystem exposes a DiskRowVisitor via beginFrame; the shared
 * diskPlannerWalk owns the catalog loop and drives it. These tests run the
 * body solo through the walk (see diskWalkHarness) so the assertions stay
 * about BODY behaviour — gates, sticky maps, crossfades.
 *
 * Coverage focus:
 *   - emits a ProceduralDiskInstance for every galaxy whose apparent
 *     size is in the (8, ∞) band with finite orientation
 *   - emits nothing for galaxies below 8 px
 *   - emits nothing for galaxies with NaN axisRatio / positionAngleDeg
 *   - respects visibleCatalogs
 *   - stride decimation walks 1/N of the cloud per frame and the
 *     sticky map keeps un-visited galaxies on screen between sweeps
 *   - `lastOutput` is updated each frame
 */

import type { GalaxyCatalogId } from '../../../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import { GALAXY_CATALOG_IDS } from '../../../../../../src/data/galaxyCatalog/galaxyCatalogIds';
import { describe, it, expect } from 'vitest';
import {
  createProceduralDiskSubsystem,
  type ProceduralDiskDeps,
} from '../../../../../../src/layers/galaxyCatalog/disks/procedural/subsystems/proceduralDiskSubsystem';
import { createDiskPlannerWalk } from '../../../../../../src/layers/galaxyCatalog/lod/subsystems/diskPlannerWalk';
import { runProceduralSolo } from '../../../../../services/engine/subsystems/diskWalkHarness';
import type { GalaxyCatalog } from '../../../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { OrbitCamera } from '../../../../../../src/@types/camera/orbitCamera/OrbitCamera';
import { makeGalaxyCatalog } from '../../../../../fixtures/makeGalaxyCatalog';
import { cartesianToRaDec } from '../../../../../../src/utils/math/cartesianToRaDec';
import { galaxyCacheKey } from '../../../../../../src/layers/galaxyCatalog/lod/utils/galaxyCacheKey';
import { galaxyRecordsOver } from '../../../../../support/galaxyRecordsOver';

const ALL_CATALOGS: ReadonlySet<GalaxyCatalogId> = new Set(GALAXY_CATALOG_IDS);

function makeDenseCloud(count: number, ar = 0.7, pa = 45): GalaxyCatalog {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = 10;
    positions[i * 3 + 1] = 0.001 * i;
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

function makeCam(): OrbitCamera {
  return {
    target: [10, 0, 0] as unknown as Float32Array,
    distance: 0.05,
    yaw: 0,
    pitch: 0,
    fovYRad: (60 * Math.PI) / 180,
    aspect: 16 / 9,
    near: 0.001,
    far: 10000,
    position: new Float32Array([9.95, 0, 0]),
  } as unknown as OrbitCamera;
}

function makeInput(
  catalogs: Map<GalaxyCatalogId, GalaxyCatalog>,
  visibleCatalogs: ReadonlySet<GalaxyCatalogId> = ALL_CATALOGS,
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
    // Live surface-brightness sliders — arbitrary but plausible defaults;
    // these tests care about gating/sticky-map/crossfade behaviour, not
    // the exact brightness math (covered by galaxySbAmp.test.ts).
    sbScale: 5,
    sbMax: 30,
    brightness: 1,
    sourceOpacity,
  };
}

describe('createProceduralDiskSubsystem', () => {
  it('emits one ProceduralDiskInstance per galaxy above 8 px with finite orientation', () => {
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createProceduralDiskSubsystem();
    const clouds = new Map([['sdss' as const, makeDenseCloud(4)]]);
    const out = runProceduralSolo(walk, sys, makeInput(clouds));
    expect(out.instances.length).toBe(4);
  });

  // Survey-fade regression (mirrors texturedDiskSubsystem's coverage): a
  // source whose live opacity is 0.25 must scale `sbAmp` — the fragment's
  // sole brightness/alpha multiplier — by 0.25.
  it('scales sbAmp by the source opacity sampled via sourceOpacity', () => {
    const clouds = new Map([['sdss' as const, makeDenseCloud(1)]]);

    const full = runProceduralSolo(
      createDiskPlannerWalk({ decimationFactor: 1 }),
      createProceduralDiskSubsystem(),
      makeInput(clouds, undefined, () => 1),
    );
    const quarter = runProceduralSolo(
      createDiskPlannerWalk({ decimationFactor: 1 }),
      createProceduralDiskSubsystem(),
      makeInput(clouds, undefined, () => 0.25),
    );

    expect(full.instances[0]!.sbAmp).toBeGreaterThan(0);
    expect(quarter.instances[0]!.sbAmp).toBeCloseTo(full.instances[0]!.sbAmp * 0.25, 5);
  });

  it('emits nothing for a cloud whose source bit is clear', () => {
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createProceduralDiskSubsystem();
    const clouds = new Map([['sdss' as const, makeDenseCloud(4)]]);
    const out = runProceduralSolo(walk, sys, makeInput(clouds, new Set()));
    expect(out.instances.length).toBe(0);
  });

  it('skips galaxies with NaN orientation', () => {
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createProceduralDiskSubsystem();
    const clouds = new Map([['sdss' as const, makeDenseCloud(4, NaN, NaN)]]);
    const out = runProceduralSolo(walk, sys, makeInput(clouds));
    expect(out.instances.length).toBe(0);
  });

  it('decimationFactor=2 walks half the cloud per frame, sticky map covers gap', () => {
    const walk = createDiskPlannerWalk({ decimationFactor: 2 });
    const sys = createProceduralDiskSubsystem();
    const clouds = new Map([['sdss' as const, makeDenseCloud(4)]]);
    const out1 = runProceduralSolo(walk, sys, makeInput(clouds));
    expect(out1.instances.length).toBe(2);
    const out2 = runProceduralSolo(walk, sys, makeInput(clouds));
    // Frame 2: cursor visits the other 2 indices; sticky entries from
    // frame 1 persist, so total stays at 4.
    expect(out2.instances.length).toBe(4);
  });

  it('emits the (source, localIdx) identity for each instance', () => {
    // decimationFactor:1 visits all rows in a single frame.
    // The 4-row cloud uses the same camera/size setup as the existing
    // 'emits one ProceduralDiskInstance per galaxy above 8 px' test —
    // known to produce 4 emitted instances.
    const walk = createDiskPlannerWalk({ decimationFactor: 1 });
    const sys = createProceduralDiskSubsystem();
    const clouds = new Map([['sdss' as const, makeDenseCloud(4)]]);
    const out = runProceduralSolo(walk, sys, makeInput(clouds));
    expect(out.instances.length).toBe(4);
    // Every instance must carry the SDSS source code.
    for (const ins of out.instances) {
      expect(ins.source).toBe('sdss');
    }
    // Back-to-front sort reorders instances, so check the SET of localIdx
    // values rather than positional order.
    const localIdxSet = new Set(out.instances.map((ins) => ins.localIdx));
    expect(localIdxSet).toEqual(new Set([0, 1, 2, 3]));
  });

  describe('famous-WebP crossfade (procFadeOut override)', () => {
    /**
     * Minimal atlas stub. The subsystem only ever calls `isLoaded(key)` on
     * the loaded-photo path — everything else can throw to prove the negative.
     */
    function makeStubAtlas(loadedKeys: ReadonlySet<string>) {
      return {
        isLoaded: (key: string) => loadedKeys.has(key),
        // Surface that the subsystem doesn't touch the rest of the atlas
        // API.  If a future change starts calling these, the test will
        // tell us — and we can decide whether the new call site is
        // appropriate.
        allocate: () => {
          throw new Error('atlas.allocate not expected');
        },
        upload: () => {
          throw new Error('atlas.upload not expected');
        },
        enqueueFetch: () => {
          throw new Error('atlas.enqueueFetch not expected');
        },
        isFailed: () => {
          throw new Error('atlas.isFailed not expected');
        },
        inFlightCount: () => {
          throw new Error('atlas.inFlightCount not expected');
        },
        setEvictHandler: () => {
          throw new Error('atlas.setEvictHandler not expected');
        },
        destroy: () => {},
      } as unknown as ProceduralDiskDeps['atlas'];
    }

    it('keeps procFadeOut at 1.0 when no atlas is injected', () => {
      // Same fixture as the SDSS path above — explicitly asserts that
      // the new code path doesn't disturb instances when the dep is
      // absent (tests + back-compat).
      const walk = createDiskPlannerWalk({ decimationFactor: 1 });
      const sys = createProceduralDiskSubsystem();
      const clouds = new Map([['famousGalaxy' as const, makeDenseCloud(2)]]);
      const out = runProceduralSolo(walk, sys, makeInput(clouds));
      expect(out.instances.length).toBe(2);
      for (const ins of out.instances) expect(ins.procFadeOut).toBe(1.0);
    });

    it('leaves 35 % of the glow under a loaded survey photo, all of it without one', () => {
      const cloud = makeDenseCloud(2);
      // Row 0 has its photo; row 1 is pending or failed, which the atlas never marks loaded.
      const [ra, dec] = cartesianToRaDec(10, 0, 0);
      const out = runProceduralSolo(
        createDiskPlannerWalk({ decimationFactor: 1 }),
        createProceduralDiskSubsystem({ atlas: makeStubAtlas(new Set([galaxyCacheKey(ra, dec)])) }),
        makeInput(new Map([['sdss' as const, cloud]])),
      );
      const byRow = [...out.instances].sort((a, b) => a.localIdx - b.localIdx);
      expect(byRow[0]!.procFadeOut).toBeCloseTo(0.35, 5);
      expect(byRow[1]!.procFadeOut).toBe(1);
    });

    it('lets a famous picture replace the whole glow', () => {
      const [ra, dec] = cartesianToRaDec(10, 0, 0);
      const out = runProceduralSolo(
        createDiskPlannerWalk({ decimationFactor: 1 }),
        createProceduralDiskSubsystem({ atlas: makeStubAtlas(new Set([galaxyCacheKey(ra, dec)])) }),
        makeInput(new Map([['famousGalaxy' as const, makeDenseCloud(1)]])),
      );
      expect(out.instances[0]!.procFadeOut).toBe(0);
    });
  });

  describe('glow size', () => {
    const glow = (source: GalaxyCatalogId) =>
      runProceduralSolo(
        createDiskPlannerWalk({ decimationFactor: 1 }),
        createProceduralDiskSubsystem(),
        makeInput(new Map([[source, makeDenseCloud(1)]])),
      ).instances[0]!;

    it('draws a famous galaxy at its true diameter and a survey galaxy padded four times', () => {
      expect(glow('famousGalaxy').sizeWorldMpc).toBeCloseTo(0.05, 9);
      expect(glow('sdss').sizeWorldMpc).toBeCloseTo(0.2, 9);
    });
  });
});
