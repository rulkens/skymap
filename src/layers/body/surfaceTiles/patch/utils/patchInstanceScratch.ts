import type { PatchInstanceColumns } from '../@types/PatchInstanceColumns';
import { PATCH_INSTANCE } from '../data/patchInstance';
import { SURFACE_TILE_PATCH_CAPACITY } from '../data/surfaceTilePatchCapacity';

const N = SURFACE_TILE_PATCH_CAPACITY;

/**
 * The draw's CPU staging: one column per `PatchInstance` field, filled per patch, and the bytes
 * `writeInstances` lays them into (`bytes`, uploaded in one `writeBuffer`). Allocated once at the
 * renderer's patch capacity, shared by every draw: `queue.writeBuffer` copies before returning.
 */
export const PATCH_INSTANCE_SCRATCH: {
  readonly columns: PatchInstanceColumns;
  readonly bytes: Float32Array;
} = {
  columns: {
    originRelEyeM: new Float32Array(N * 3),
    fadeWeight: new Float32Array(N),
    lon0Rad: new Float32Array(N),
    lat0Rad: new Float32Array(N),
    dLonRad: new Float32Array(N),
    dLatRad: new Float32Array(N),
    albedoRect: new Float32Array(N * 4),
    fallbackRect: new Float32Array(N * 4),
    nightRect: new Float32Array(N * 4),
    heightSlotOrigin: new Float32Array(N * 2),
    edgeCoarser: new Float32Array(N),
    heightCells: new Float32Array(N),
    horizonRect: new Float32Array(N * 4),
  },
  bytes: new Float32Array((N * PATCH_INSTANCE.size) / 4),
};
