import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolveDataFile } from '../../utils/data/resolveDataFile';
import { VOLUME_PYRAMID_DATA_PREFIX } from '../../../src/data/volume/volumePyramidDataPrefix';
import { VOLUME_BRICK_EDGE as E } from '../../../src/data/volume/volumeBrickEdge';
import { decodeArchiveIndex } from '../../../src/utils/archive/decodeArchiveIndex';
import { findArchiveEntry } from '../../../src/utils/archive/findArchiveEntry';
import { volumeBrickArchivePath } from '../../../src/utils/volume/volumeBrickArchivePath';
import { VOLUME_UNIT_TO_MPC } from '../../../packages/shared/src/data/volume/volumeUnitToMpc';
import { dustAxisParts } from '../utils/dustAxisParts';
import { DUST_CODE_CURVE } from '../../../src/layers/interstellarDust/volume/data/dustCodeCurve.constants';
import type { DustBricks } from '../../@types/volumes/DustBricks';
import type { VolumePyramidSidecar } from '../../../src/@types/data/volume/VolumePyramidSidecar';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** A dust field's sidecar and r8 level-0 archive under `dataDir` (hashed names resolved through
 *  the manifest), every brick inflated: the codes the runtime uploads, uncompressed. */
export function readDustBricks(dataDir: string, id: string): DustBricks {
  const read = (path: string) => readFileSync(resolveDataFile(dataDir, path));
  const sidecar = JSON.parse(
    read(`${VOLUME_PYRAMID_DATA_PREFIX}/${id}.json`).toString('utf8'),
  ) as VolumePyramidSidecar;
  if (sidecar.frame !== 'galactic') throw new Error(`${id}: frame ${sidecar.frame}, not galactic`);
  if (sidecar.codeCurve !== DUST_CODE_CURVE) {
    throw new Error(
      `${id}: codes on '${sidecar.codeCurve}', dustColumnTau decodes '${DUST_CODE_CURVE}'`,
    );
  }
  const toPc = VOLUME_UNIT_TO_MPC[sidecar.unit] / VOLUME_UNIT_TO_MPC.pc;
  const { originVox, dims } = sidecar.dataBox;

  const index = decodeArchiveIndex(read(volumeBrickArchivePath(id, 'r8')));
  const parts = new Map<number, Buffer>();
  const grid = dims.map((d) => Math.ceil(d / E)) as Vec3;
  const empty = new Uint8Array(E ** 3);
  const bricks = Array.from({ length: grid[0] * grid[1] * grid[2] }, (_, b) => {
    const entry = findArchiveEntry(index, b);
    if (!entry) throw new Error(`${id}: brick ${b} missing from the r8 index`);
    if (entry.length === 0) return empty;
    if (!parts.has(entry.part))
      parts.set(entry.part, read(volumeBrickArchivePath(id, 'r8', entry.part)));
    const codes = gunzipSync(
      parts.get(entry.part)!.subarray(entry.offset, entry.offset + entry.length),
    );
    if (codes.length !== E ** 3) throw new Error(`${id}: brick ${b} is ${codes.length} B`);
    return new Uint8Array(codes.buffer, codes.byteOffset, codes.length);
  });

  return {
    boxLoPc: [0, 1, 2].map(
      (a) => (sidecar.origin[a]! + originVox[a]! * sidecar.voxelSize) * toPc,
    ) as Vec3,
    voxelPc: sidecar.voxelSize * toPc,
    dims,
    ...dustAxisParts(dims),
    codeTop: sidecar.codeTop,
    bricks,
  };
}
