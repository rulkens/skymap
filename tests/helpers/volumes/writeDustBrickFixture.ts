import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brickEntryBytes } from '../../../tools/volumes/utils/brickEntryBytes';
import { cutBrick } from '../../../tools/volumes/utils/cutBrick';
import { encodeVolumeLevel } from '../../../tools/volumes/utils/encodeVolumeLevel';
import { writeBrickArchive } from '../../../tools/volumes/utils/writeBrickArchive';
import { DUST_CODE_CURVE } from '../../../src/layers/interstellarDust/volume/data/dustCodeCurve.constants';
import { VOLUME_PYRAMID_DATA_PREFIX } from '../../../src/data/volume/volumePyramidDataPrefix';
import type { VolumePyramidSidecar } from '../../../src/@types/data/volume/VolumePyramidSidecar';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

export const DUST_FIXTURE_ID = 'dust-fixture';
/** ZGR23 per pc, uniform where galactic x > DUST_FIXTURE_CLOUD_FROM_PC. It is the encoding peak, so
 *  code 255 decodes to it exactly. */
export const DUST_FIXTURE_RHO = 0.01;
export const DUST_FIXTURE_CLOUD_FROM_PC = 10;

/** Writes a two-brick galactic dust field into `dataDir` through the bake's own encoder and brick
 *  writer. The box is [−96, 96] × [−48, 48]² pc at 2 pc, the Sun on the face between brick 0 (all
 *  zero, so an empty entry) and brick 1 (the cloud). */
export function writeDustBrickFixture(dataDir: string): void {
  const E = 48;
  const dims: Vec3 = [2 * E, E, E];
  const values = new Float32Array(dims[0] * dims[1] * dims[2]); // C-order, x slowest
  for (let x = 0; x < dims[0]; x++) {
    const rho = -95 + 2 * x > DUST_FIXTURE_CLOUD_FROM_PC ? DUST_FIXTURE_RHO : 0;
    values.fill(rho, x * E * E, (x + 1) * E * E);
  }
  const byId = new Map<number, Uint8Array>();
  for (let bx = 0; bx < 2; bx++) {
    const box = { originVox: [bx * E, 0, 0] as Vec3, dims: [E, E, E] as Vec3 };
    const slab = encodeVolumeLevel(values, dims, box, DUST_FIXTURE_RHO, DUST_CODE_CURVE, 0);
    const brick = cutBrick(slab, { sliceBytes: E * E, brickSliceBytes: E * E }, 0, 0);
    byId.set(bx, brickEntryBytes(brick, brick));
  }
  writeBrickArchive(dataDir, DUST_FIXTURE_ID, 'r8', byId);
  const sidecar: VolumePyramidSidecar = {
    gridDims: dims,
    unit: 'pc',
    voxelSize: 2,
    origin: [-96, -48, -48],
    frame: 'galactic',
    dataBox: { originVox: [0, 0, 0], dims },
    levelMax: [DUST_FIXTURE_RHO, DUST_FIXTURE_RHO, DUST_FIXTURE_RHO, DUST_FIXTURE_RHO],
    codeCurve: DUST_CODE_CURVE,
    codeTop: DUST_FIXTURE_RHO,
  };
  mkdirSync(join(dataDir, VOLUME_PYRAMID_DATA_PREFIX), { recursive: true });
  writeFileSync(
    join(dataDir, VOLUME_PYRAMID_DATA_PREFIX, `${DUST_FIXTURE_ID}.json`),
    JSON.stringify(sidecar),
  );
}
