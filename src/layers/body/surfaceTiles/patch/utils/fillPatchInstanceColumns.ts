import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { SurfaceCutTile } from '../../plan/@types/SurfaceCutTile';
import type { PatchInstanceColumns } from '../@types/PatchInstanceColumns';
import { NO_HORIZON_RECT } from '../../../../../data/gpu/horizonRects';
import { HEIGHT_ATLAS_SLOTS_PER_ROW } from '../../format/data/surfaceTileParams';
import { HEIGHT_POSTS_PER_TILE } from '../../format/data/heightTileFormat';
import { horizonRectOf } from '../../horizon/utils/horizonRectOf';
import { patchOriginRelEyeM } from '../subsystems/patchOriginRelEyeM';
import { surfaceTileFadeWeight } from '../subsystems/surfaceTileFadeWeight';

/** `(origin.x, origin.y, scale.x, scale.y)` in the atlas. */
function rect(
  column: Float32Array,
  i: number,
  tile: { readonly atlasUvOrigin: readonly number[]; readonly atlasUvScale: readonly number[] },
): void {
  column[i * 4] = tile.atlasUvOrigin[0]!;
  column[i * 4 + 1] = tile.atlasUvOrigin[1]!;
  column[i * 4 + 2] = tile.atlasUvScale[0]!;
  column[i * 4 + 3] = tile.atlasUvScale[1]!;
}

/**
 * Fill patch `i`'s entry of every column from `tile`. `nowMs` is read once per draw, so every
 * tile's fade sees the same instant. `noShadows` gives every patch `NO_HORIZON_RECT`, so the
 * fragment skips the horizon lookup and draws lit.
 */
export function fillPatchInstanceColumns(
  columns: PatchInstanceColumns,
  tiles: readonly SurfaceCutTile[],
  count: number,
  radiusM: number,
  eyeRelBodyM: Readonly<Vec3>,
  nowMs: number,
  noShadows: boolean,
): void {
  const c = columns as { [K in keyof PatchInstanceColumns]: Float32Array };
  for (let i = 0; i < count; i++) {
    const tile = tiles[i]!;
    // No fallback: fadeWeight 1 with the fallback rect aliased to the primary, so the
    // fragment's mix() needs no branch.
    const fallback = tile.albedo.fallback ?? tile.albedo;
    // Night never reads 'empty' (no empty night tile is baked): the sentinel maps to "no tile"
    // like null, which leaves the rect zero-scale so the fragment falls back to the global map.
    const night = tile.standalone.night === 'empty' ? null : tile.standalone.night;
    const slotOriginX = (tile.height.slot % HEIGHT_ATLAS_SLOTS_PER_ROW) * HEIGHT_POSTS_PER_TILE;
    const slotOriginY =
      Math.floor(tile.height.slot / HEIGHT_ATLAS_SLOTS_PER_ROW) * HEIGHT_POSTS_PER_TILE;
    const { anchor, albedo, height } = tile;

    // The shader rebuilds the patch frame from the f32 anchor written beside the origin, so the
    // origin must come from the same rounded anchor (spec 7.1) or every patch shifts ~0.13 m.
    c.originRelEyeM.set(patchOriginRelEyeM(anchor, radiusM, eyeRelBodyM), i * 3);
    c.fadeWeight[i] = surfaceTileFadeWeight(albedo, nowMs);
    c.lon0Rad[i] = anchor.lon0Rad;
    c.lat0Rad[i] = anchor.lat0Rad;
    c.dLonRad[i] = anchor.dLonRad;
    c.dLatRad[i] = anchor.dLatRad;
    rect(c.albedoRect, i, albedo);
    rect(c.fallbackRect, i, fallback);
    if (night === null) c.nightRect.fill(0, i * 4, i * 4 + 4);
    else rect(c.nightRect, i, night);
    c.heightSlotOrigin[i * 2] = slotOriginX + height.originPosts[0];
    c.heightSlotOrigin[i * 2 + 1] = slotOriginY + height.originPosts[1];
    // One bit per edge, see `io.wesl`'s `edgeCoarser` comment.
    c.edgeCoarser[i] =
      tile.edgeCoarser[0] |
      (tile.edgeCoarser[1] << 1) |
      (tile.edgeCoarser[2] << 2) |
      (tile.edgeCoarser[3] << 3);
    // Cells across the leaf's sub-rect of its height tile.
    c.heightCells[i] = (HEIGHT_POSTS_PER_TILE - 1) >> height.levelDelta;
    c.horizonRect.set(noShadows ? NO_HORIZON_RECT : horizonRectOf(tile.standalone.horizon), i * 4);
  }
}
