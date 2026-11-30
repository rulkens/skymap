import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { ChromatinCube } from '../@types/ChromatinCube';
import type { ChromatinDraw } from '../@types/ChromatinDraw';
import type { ChromatinPlan } from '../@types/ChromatinPlan';
import type { ChromatinTiles } from '../@types/ChromatinTiles';
import type { NucleusMask } from '../@types/NucleusMask';
import {
  CHROMATIN_CHUNK_CULL_UM,
  CHROMATIN_CORNERS,
  CHROMATIN_CULL_MARGIN_UM,
  CHROMATIN_ENTRY_CHUNK_BITS,
  CHROMATIN_FULL_DETAIL_NM,
  CHROMATIN_MESH_FAR_NM,
  CHROMATIN_SEEN_DEPTH_UM,
  CHROMATIN_THIN_FADE_SHARE,
  CHROMATIN_TILE_UM,
  CHROMATIN_WHOLE_TILE_ZERO,
} from '../data/chromatinLod.constants';
import { chromatinDepthTo } from './chromatinDepthTo';
import { emptyAtTileCorners } from './emptyAtTileCorners';

const NM_PER_UM = 1000;

/** The share of a chunk's items kept at `distanceUm` (item.wesl's thinning, at its nearest),
 * widened by the fade as the shader widens it. */
const keptShare = (distanceUm: number): number =>
  Math.min(
    1,
    (CHROMATIN_FULL_DETAIL_NM / (distanceUm * NM_PER_UM)) ** 2 / (1 - CHROMATIN_THIN_FADE_SHARE),
  );

const nextPow2Log = (n: number): number => Math.ceil(Math.log2(Math.max(1, n)));

/** A box grown by `margin` against six inward planes, as the sphere round it (over-keeps). */
function boxInFrustum(planes: ArrayLike<number>, lo: Vec3, hi: Vec3, margin: number): boolean {
  const cx = 0.5 * (lo[0] + hi[0]);
  const cy = 0.5 * (lo[1] + hi[1]);
  const cz = 0.5 * (lo[2] + hi[2]);
  const r = 0.5 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + margin;
  for (let p = 0; p < 24; p += 4) {
    if (planes[p]! * cx + planes[p + 1]! * cy + planes[p + 2]! * cz + planes[p + 3]! < -r) {
      return false;
    }
  }
  return true;
}

const boxDistance = (camera: Vec3, lo: Vec3, hi: Vec3): number =>
  Math.hypot(
    Math.max(lo[0] - camera[0], 0, camera[0] - hi[0]),
    Math.max(lo[1] - camera[1], 0, camera[1] - hi[1]),
    Math.max(lo[2] - camera[2], 0, camera[2] - hi[2]),
  );

/**
 * One frame's chromatin draws, culled on the CPU by tile and, near the camera, by chunk; nothing per
 * item. Each kept chunk draws the prefix of its shuffled items the nearest of it needs
 * (`keptShare` × the chunk, up to the next power of two, the shader thinning the rest); a far tile
 * draws whole at the level its nearest point needs, or, under one item a chunk, the first chunks of
 * `sparseOrder` (chunks by thinning offset) whose offset passes. `camera` and `planes` are in the
 * cell's µm (`cameraFromClip`, `frustumPlanesFromViewProj` of the cell's clip matrix); `turns` are
 * `properCubeRotations()`, row-major; `cut` the cut in the same µm (n·x > w is cut away, all zero for
 * none): a tile wholly past it never draws, nor one whose nearest point lies behind more than the
 * seen depth of chromatin in `mask` (`chromatinDepthTo`).
 */
export function planChromatinDraw(
  cube: ChromatinCube,
  sortedOffsets: Float32Array,
  tiles: ChromatinTiles,
  turns: readonly (readonly number[])[],
  mask: NucleusMask,
  camera: Vec3,
  planes: ArrayLike<number>,
  cut: Vec4,
): ChromatinPlan {
  const { chunkItems, chunkCount, chunks } = cube;
  const tileOfSlot: number[] = [];
  const emptyUmOfSlot: number[][] = [];
  const nearEntries: number[] = [];
  const chunkBuckets = new Map<number, number[]>();
  const tileBuckets = new Map<number, number[]>();
  const push = (buckets: Map<number, number[]>, key: number, entry: number) => {
    const bucket = buckets.get(key) ?? [];
    bucket.push(entry);
    buckets.set(key, bucket);
  };
  const lo: Vec3 = [0, 0, 0];
  const hi: Vec3 = [0, 0, 0];
  const rowAxis = [0, 0, 0];
  const rowSign = [0, 0, 0];
  const boxOf = (t: number): [Vec3, Vec3] => {
    const corner = [0, 1, 2].map((a) => tiles.corners[3 * t + a]! * CHROMATIN_TILE_UM);
    const tileLo: Vec3 = [corner[0]!, corner[1]!, corner[2]!];
    return [
      tileLo,
      [tileLo[0] + CHROMATIN_TILE_UM, tileLo[1] + CHROMATIN_TILE_UM, tileLo[2] + CHROMATIN_TILE_UM],
    ];
  };
  // Nearest tiles first, and below the nearest levels first: what is drawn first hides the rest
  // from the depth test before it is shaded.
  const nearOf = Array.from(tiles.turns, (_, t) => boxDistance(camera, ...boxOf(t)));
  const byDistance = Array.from(nearOf.keys()).sort((a, b) => nearOf[a]! - nearOf[b]!);
  for (const t of byDistance) {
    const [tileLo, tileHi] = boxOf(t);
    const keptMin = [0, 1, 2].reduce(
      (sum, a) => sum + Math.min(cut[a]! * tileLo[a]!, cut[a]! * tileHi[a]!),
      0,
    );
    if (keptMin > cut[3] || !boxInFrustum(planes, tileLo, tileHi, CHROMATIN_CULL_MARGIN_UM))
      continue;
    const nearestPoint = [0, 1, 2].map((a) =>
      Math.min(Math.max(camera[a]!, tileLo[a]!), tileHi[a]!),
    ) as Vec3;
    const depth = chromatinDepthTo(mask, camera, nearestPoint, cut);
    if (depth > CHROMATIN_SEEN_DEPTH_UM) continue;
    const near = nearOf[t]!;
    const turn = turns[tiles.turns[t]!]!;
    const centre = tileLo.map((v) => v + 0.5 * CHROMATIN_TILE_UM) as Vec3;
    const corners = emptyAtTileCorners(mask, camera, cut, centre, turn, CHROMATIN_TILE_UM);
    // A chunk's depth with the most empty stretch any item of the tile is given (the shader
    // interpolates the corners), so no chunk the shader keeps is culled.
    const empty = Math.max(...corners);
    const share = keptShare(near);
    const slot = tileOfSlot.length;
    if (near >= CHROMATIN_CHUNK_CULL_UM) {
      const perChunk = chunkItems * share;
      let level: number;
      if (perChunk >= 1) level = nextPow2Log(perChunk);
      else {
        let kept = 0;
        for (let span = sortedOffsets.length; span > 0; span >>= 1) {
          while (
            kept + span <= sortedOffsets.length &&
            sortedOffsets[kept + span - 1]! < perChunk
          ) {
            kept += span;
          }
        }
        if (kept === 0) continue;
        level = Math.ceil(Math.log2(kept / chunkCount));
      }
      tileOfSlot.push(t);
      emptyUmOfSlot.push(corners);
      push(tileBuckets, level, slot);
      continue;
    }
    // A cube turn maps a box to a box: each cell axis reads one chunk axis, maybe flipped.
    for (let row = 0; row < 3; row++) {
      rowAxis[row] = turn[3 * row]! !== 0 ? 0 : turn[3 * row + 1]! !== 0 ? 1 : 2;
      rowSign[row] = turn[3 * row + rowAxis[row]!]!;
    }
    let used = false;
    for (let c = 0; c < chunkCount; c++) {
      const at = 8 * c;
      for (let row = 0; row < 3; row++) {
        const axis = rowAxis[row]!;
        const sign = rowSign[row]!;
        const a = chunks[at + axis]! * sign;
        const b = chunks[at + 4 + axis]! * sign;
        lo[row] = centre[row]! + Math.min(a, b) / NM_PER_UM;
        hi[row] = centre[row]! + Math.max(a, b) / NM_PER_UM;
      }
      // A near chunk's bounds already hold its items (the bake pads them past a grown nucleosome).
      if (!boxInFrustum(planes, lo, hi, 0)) continue;
      const chunkNear = boxDistance(camera, lo, hi);
      if (chunkNear - empty > CHROMATIN_SEEN_DEPTH_UM) continue;
      const perChunk = chunkItems * keptShare(chunkNear);
      if (perChunk < 1 && chunks[at + 3]! >= perChunk) continue;
      const entry = (slot << CHROMATIN_ENTRY_CHUNK_BITS) | c;
      push(chunkBuckets, nextPow2Log(perChunk), entry);
      if (chunkNear * NM_PER_UM < CHROMATIN_MESH_FAR_NM) nearEntries.push(entry);
      used = true;
    }
    if (used) {
      tileOfSlot.push(t);
      emptyUmOfSlot.push(corners);
    }
  }

  const entries: number[] = [];
  const draws: ChromatinDraw[] = [];
  const emit = (code: number, perEntry: number, bucket: number[]) => {
    draws.push({
      baseVertex: code * CHROMATIN_CORNERS,
      firstInstance: entries.length * perEntry,
      instanceCount: bucket.length * perEntry,
    });
    for (const entry of bucket) entries.push(entry);
  };
  for (const [level, bucket] of [...chunkBuckets].sort((a, b) => b[0] - a[0])) {
    emit(level, 1 << level, bucket);
  }
  for (const [level, bucket] of [...tileBuckets].sort((a, b) => b[0] - a[0])) {
    const perTile = level >= 0 ? chunkCount << level : Math.ceil(chunkCount / 2 ** -level);
    emit(CHROMATIN_WHOLE_TILE_ZERO + level, perTile, bucket);
  }
  // The near chunks again, whole, for the nucleosome meshes: their instances read 64 items an entry.
  const nearDraw: ChromatinDraw | null =
    nearEntries.length === 0
      ? null
      : {
          baseVertex: 0,
          firstInstance: entries.length * chunkItems,
          instanceCount: nearEntries.length * chunkItems,
        };
  for (const entry of nearEntries) entries.push(entry);
  return { tileOfSlot, emptyUmOfSlot, entries: Uint32Array.from(entries), draws, nearDraw };
}
