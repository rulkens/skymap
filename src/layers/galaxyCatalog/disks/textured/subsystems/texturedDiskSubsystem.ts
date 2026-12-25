/**
 * texturedDiskSubsystem — LOD-2 per-frame planner body.
 *
 * The shared catalog walk ('diskPlannerWalk.ts') owns the loop, the stride
 * cursor, and the per-row geometry (camDist, px); this subsystem owns
 * everything LOD-2-specific: the px ≥ 24 gate (famous rows exempt), atlas
 * slot allocation + fetch scheduling, load-fade × distance-fade, the hi-res
 * LOD-3 fold, the per-source sticky map, the back-to-front sort, and the
 * 'DiskInstance[]' output array. 'beginFrame(input)' returns the
 * DiskRowVisitor the walk drives; the visitor's endFrame stashes the sorted
 * result on 'lastOutput'.
 *
 * Disks-only (no screen-aligned quad fallback): every encoded galaxy has finite
 * orientation via the build-pipeline fallback, so the `Number.isFinite` checks
 * below are only a corrupted-`.bin` guard.
 *
 * Ownership split with `galaxyAtlasSubsystem`: the atlas owns "did a bitmap land
 * / permanently fail?" (persistent across frames); this planner owns "when did
 * it land / is the load-fade still ramping?" (per-frame planning state).
 */

import type { Destroyable } from '../../../../../@types/rendering/Destroyable';
import type { DiskInstance } from '../@types/DiskInstance';
import type { DiskRowVisitor } from '../../../lod/@types/DiskRowVisitor';
import type { HiResFamousSubsystem } from '../../../hiResFamous/@types/HiResFamousSubsystem';
import type { TexturedDiskDeps } from '../@types/TexturedDiskDeps';
import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { TexturedDiskSubsystemWithTestSeam } from '../@types/TexturedDiskSubsystemWithTestSeam';
import { fetchGalaxyBitmap } from '../../../thumbnailAtlas/utils/fetchGalaxyBitmap';
import { surveyCutoutFovArcmin } from '../../../thumbnailAtlas/utils/surveyCutoutFovArcmin';
import { createDeadHostSet } from '../../../../../utils/network/createDeadHostSet';
import { cartesianToRaDec } from '../../../../../utils/math/cartesianToRaDec';
import { smoothstep } from '../../../../../utils/math/smoothstep';
import { diskQuadExtentMpc } from '../../../lod/utils/diskQuadExtentMpc';
import { footprintScale } from '../../../appearance/utils/footprintScale';
import { loadFadeAlpha } from '../utils/loadFadeAlpha';
import { purgeStrideWindow } from '../../../lod/utils/purgeStrideWindow';
import { DISK_WALK_DECIMATION } from '../../../lod/data/diskWalkDecimation';
import { byDistanceToCamera } from '../../../lod/utils/byDistanceToCamera';
import { galaxyCacheKey } from '../../../lod/utils/galaxyCacheKey';
import { resolveDiskPlacement } from '../utils/resolveDiskPlacement';
import { hiResLayerFold } from '../../../hiResFamous/utils/hiResLayerFold';
import {
  APPARENT_SIZE_THRESHOLD_PX,
  FADE_BAND_PX,
  DISK_THRESHOLD_PX,
} from '../../../lod/data/galaxyLodBands';
import type { TexturedDiskFrameInput } from '../@types/TexturedDiskFrameInput';
import type { TexturedDiskFrameOutput } from '../@types/TexturedDiskFrameOutput';

/** Load-fade duration once a bitmap lands (ms). */
const LOAD_FADE_MS = 400;

/**
 * A visitor that ignores every walk callback. Returned by `beginFrame` after
 * `destroy()` so a post-teardown frame does no work and leaves `lastOutput`
 * untouched.
 */
const NOOP_ROW_VISITOR: DiskRowVisitor = {
  onSourceHidden() {},
  beginBlock() {},
  onRow() {},
  endSource() {},
  endFrame() {},
};

export function createTexturedDiskSubsystem(
  deps: TexturedDiskDeps,
): TexturedDiskSubsystemWithTestSeam {
  // No requestRender dep: the planner runs inside frames, and async bitmap
  // arrivals wake the loop via the atlas subsystem's onResult.
  const { atlas } = deps;
  const fetcher = deps.fetcher ?? fetchGalaxyBitmap;
  // Per-subsystem, not per-process: this is the only consumer whose fetches
  // reach SDSS/DSS (the hi-res planner only ever hits our own origin), so the
  // set has exactly one writer and needs no global to be shared through.
  const deadHosts = createDeadHostSet();
  // Mutable binding rather than `const` so `setHiResFamous(...)` can
  // swap the planner reference on tier change without rebuilding the
  // whole subsystem (which would discard per-key load-fade timestamps
  // for unrelated SDSS / 2MRS / GLADE galaxies).  See the
  // `setHiResFamous` docstring on `TexturedDiskSubsystem`.
  let hiResFamous = deps.hiResFamous;

  // Load-fade timing — separate from the atlas's `bitmapReady`/`bitmapFailed`
  // set membership.  Cleared via the atlas's eviction handler so we don't
  // leak entries for recycled slots.
  const bitmapReadyTime = new Map<string, number>();

  atlas.setEvictHandler((key) => {
    bitmapReadyTime.delete(key);
  });

  const stickyDisksBySource = new Map<GalaxyCatalogId, Map<number, DiskInstance>>();

  let frameCounter = 0;
  let destroyed = false;

  // The last frame's stamped clock, held so code that runs OUTSIDE a frame
  // (the async bitmap-arrival callback, hasFadingContent) reads the frame
  // clock instead of sampling performance.now(). At most one frame stale —
  // irrelevant to a 400 ms load-fade — and deterministic under a stepped
  // recorder clock.
  let lastFrameNowMs = 0;

  let lastOutput: TexturedDiskFrameOutput = { disks: [] };

  function stickyFor(source: GalaxyCatalogId): Map<number, DiskInstance> {
    let sticky = stickyDisksBySource.get(source);
    if (!sticky) {
      sticky = new Map();
      stickyDisksBySource.set(source, sticky);
    }
    return sticky;
  }

  function beginFrame(input: TexturedDiskFrameInput): DiskRowVisitor {
    // Post-destroy frames start no work and leave lastOutput untouched — the
    // walk drives a no-op visitor and returns the last good result.
    if (destroyed) return NOOP_ROW_VISITOR;

    const { famousGalaxiesMeta, nowMs } = input;
    const camPosition = input.cam.position;
    frameCounter++;
    lastFrameNowMs = nowMs;

    const disks: DiskInstance[] = [];

    // Hoisted per block by beginBlock so onRow does no map lookup — the
    // walk guarantees beginBlock precedes every onRow of that block.
    let stickyDisks: Map<number, DiskInstance> = new Map();
    // The source's live survey-fade opacity, sampled ONCE per source (not per
    // row — the row loop scales with ~2.5M galaxies) so a hidden catalog's
    // disks fade out with its point sprites instead of staying at full alpha
    // until the mask bit clears.
    let sourceOpacity = 1;
    // The block's ordinal base, hoisted with the sticky map.
    let ordinalBase = 0;

    const visitor: DiskRowVisitor = {
      onSourceHidden(source) {
        stickyFor(source).clear();
      },

      beginBlock(source, windowStart, windowEnd, blockOrdinalBase) {
        stickyDisks = stickyFor(source);
        sourceOpacity = input.sourceOpacity(source);
        ordinalBase = blockOrdinalBase;
        // Purge sticky entries inside the current stride window — the
        // row visits are authoritative for those ordinals.
        purgeStrideWindow(stickyDisks, windowStart, windowEnd);
      },

      onRow(source, block, i, x, y, z, _camDist, px) {
        if (source !== 'famousGalaxy' && px < APPARENT_SIZE_THRESHOLD_PX) return;
        // Famous meta, the hi-res fold and the sticky map all key by ordinal.
        const ordinal = ordinalBase + i;

        // The meta sidecar (`famous_galaxies_meta.json`) loads async and
        // defaults to `[]` until it resolves. Enqueueing before it lands
        // would fetch with `famousId: undefined`, falling through to the
        // SDSS/DSS chain (fetchGalaxyBitmap's `if (famousId)` shortcut) and
        // memoising the wrong bitmap until LRU eviction. Skip and let the
        // walk retry next frame — same pattern as hiResFamousSubsystem.
        if (source === 'famousGalaxy' && famousGalaxiesMeta[ordinal]?.id === undefined) return;

        const dKpcRow = block.diameterKpc[i]!;
        const sizeWorldMpc = diskQuadExtentMpc(dKpcRow) * footprintScale(source);
        const ar = block.axisRatio[i]!;
        const pa = block.positionAngleDeg[i]!;

        // Famous-galaxy thumbnails carry a hand-authored calibration that
        // overrides catalog geometry for the EMITTED instance (size, tilt,
        // nucleus offset); `resolveDiskPlacement` folds in the no-calibration
        // default so the catalog `ar`/`pa` stay untouched for the
        // finite-orientation guard below (the corrupted-bin guard, not the
        // render values).  An absent calibration leaves the placement
        // bit-identical to the catalog path.
        const cal =
          source === 'famousGalaxy' ? famousGalaxiesMeta[ordinal]?.calibration : undefined;
        const placement = resolveDiskPlacement(sizeWorldMpc, ar, pa, cal);

        const [ra, dec] = cartesianToRaDec(x, y, z);
        const key = galaxyCacheKey(ra, dec);

        // Held for a whole stride cycle: the walk won't revisit this row sooner.
        const slot = atlas.allocate(key, frameCounter, frameCounter - DISK_WALK_DECIMATION + 1);
        if (slot === null) return;

        if (atlas.isFailed(key)) return;

        if (!atlas.isLoaded(key)) {
          // The onRow guard above already proved this id is defined for
          // Famous rows, so it's safe to capture here at enqueue time.
          const image =
            source === 'famousGalaxy'
              ? { famousId: famousGalaxiesMeta[ordinal]!.id! }
              : { fovArcmin: surveyCutoutFovArcmin(dKpcRow, Math.hypot(x, y, z)), deadHosts };
          atlas.enqueueFetch({
            key,
            priority: px,
            fetcher: () => fetcher({ ra, dec, ...image }),
            onResult: (bitmap) => {
              if (destroyed) {
                bitmap?.close();
                return;
              }
              if (!bitmap) return; // atlas already memoised the failure
              // The walk is decimated, so the slot allocated above may sit
              // unrevisited long enough for the LRU to hand it to another
              // galaxy mid-fetch — resolve by the key's CURRENT slot instead.
              // `upload` closes `bitmap` either way (uploaded or recycled).
              const uploaded = atlas.upload(key, bitmap) !== null;
              // Arrival stamps quantize to the frame clock so crossfade
              // alphas are a pure function of stamped time (deterministic
              // under a stepped recorder clock); sub-frame precision is
              // irrelevant to a 300 ms crossfade.
              if (uploaded) bitmapReadyTime.set(key, lastFrameNowMs);
            },
          });
          return;
        }

        const [u0, v0, u1, v1] = atlas.slots.slotUv(slot);

        const distFade = smoothstep(
          APPARENT_SIZE_THRESHOLD_PX,
          APPARENT_SIZE_THRESHOLD_PX + FADE_BAND_PX,
          px,
        );
        const loadFade = loadFadeAlpha(bitmapReadyTime.get(key), nowMs, LOAD_FADE_MS);
        // Survey-fade term: without it, toggling a catalog off left its
        // textured disks at full alpha through the point sprites' fade and
        // popped them out only once the planner's visible set (`visibleCatalogsOf`) dropped the source.
        const fadeAlpha = distFade * loadFade * sourceOpacity;

        // Disks-only.  The `Number.isFinite` checks are a defensive
        // guard against corrupted .bin files — every encoded galaxy
        // has finite orientation via the build-pipeline fallback.
        if (px > DISK_THRESHOLD_PX && Number.isFinite(ar) && Number.isFinite(pa)) {
          // Hi-res LOD-3 fold-in: only Famous-source rows can be assigned a
          // hi-res layer (the curated WebP atlas covers Famous galaxies only),
          // so non-Famous sources pass `undefined` and fold the -1 / 0 sentinel
          // the shader's `hiResLayerIdx >= 0` gate skips.  The famous catalog is
          // flat, so its ordinal is the Famous-source-local key `byFamousIdx` uses.
          const hiRes = hiResLayerFold(
            source === 'famousGalaxy' ? hiResFamous?.lastOutput.byFamousIdx : undefined,
            ordinal,
          );
          stickyDisks.set(ordinal, {
            x,
            y,
            z,
            sizeWorld: placement.sizeWorld,
            u0,
            v0,
            u1,
            v1,
            axisRatio: placement.axisRatio,
            positionAngleDeg: placement.positionAngleDeg,
            fadeAlpha,
            photoNorthUp: source !== 'famousGalaxy',
            hiResLayerIdx: hiRes.hiResLayerIdx,
            hiResCrossfadeAlpha: hiRes.hiResCrossfadeAlpha,
            nucleusOffset: placement.nucleusOffset,
          });
        }
      },

      endSource(source) {
        for (const d of stickyFor(source).values()) disks.push(d);
      },

      endFrame() {
        disks.sort(byDistanceToCamera(camPosition));
        lastOutput = { disks };
      },
    };
    return visitor;
  }

  function hasFadingContent(): boolean {
    // Read at the last frame's stamped clock: this predicate is consumed by
    // the same frame loop that stamps it, so "one frame stale" just extends
    // a 400 ms fade window by one frame — a no-op visually, and it keeps
    // the loop-alive decision deterministic under a stepped recorder clock.
    for (const t of bitmapReadyTime.values()) {
      if (lastFrameNowMs - t < LOAD_FADE_MS) return true;
    }
    return false;
  }

  function destroy(): void {
    destroyed = true;
    atlas.setEvictHandler(undefined);
    bitmapReadyTime.clear();
    stickyDisksBySource.clear();
    lastOutput = { disks: [] };
  }

  function setHiResFamous(next: HiResFamousSubsystem | undefined): void {
    hiResFamous = next;
  }

  const subsystem: TexturedDiskSubsystemWithTestSeam = {
    beginFrame,
    get lastOutput() {
      return lastOutput;
    },
    hasFadingContent,
    setHiResFamous,
    destroy,
    __testGetState() {
      return { bitmapReadyTime };
    },
  };
  subsystem satisfies Destroyable;
  return subsystem;
}
