import type { PatchInstanceScratch } from '../@types/PatchInstanceScratch';
import { PATCH_INSTANCE } from '../data/patchInstance.constants';
import { SURFACE_TILE_INITIAL_PATCH_CAPACITY } from '../data/surfaceTileInitialPatchCapacity.constants';

function allocate(capacity: number): PatchInstanceScratch {
  const N = capacity;
  return {
    capacity,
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
}

let current = allocate(SURFACE_TILE_INITIAL_PATCH_CAPACITY);

/**
 * The draw's CPU staging for `count` patches: one column per `PatchInstance` field, and the
 * bytes `writeInstances` lays them into (uploaded in one `writeBuffer`). Shared by every draw
 * (`queue.writeBuffer` copies before returning); doubles when a longer cut arrives, so the old
 * arrays are dropped and a draw must not hold them across calls.
 */
export function patchInstanceScratch(count: number): PatchInstanceScratch {
  if (count > current.capacity) {
    let capacity = current.capacity;
    while (capacity < count) capacity *= 2;
    current = allocate(capacity);
  }
  return current;
}
