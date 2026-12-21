import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DustOccupancy } from '../../../../@types/data/volume/DustOccupancy';
import { VOLUME_BRICK_EDGE } from '../../../../data/volume/volumeBrickEdge';
import {
  dataUrl,
  HttpError,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { decodeArchiveIndex } from '../../../../utils/archive/decodeArchiveIndex';
import { findArchiveEntry } from '../../../../utils/archive/findArchiveEntry';
import { pickVolumePyramidFormat } from '../../../../utils/volume/pickVolumePyramidFormat';
import { volumeBrickArchivePath } from '../../../../utils/volume/volumeBrickArchivePath';
import { bakeDustOccupancy } from '../utils/bakeDustOccupancy';

/** The occupancy from the level-0 archive's index, the one the detail region reads (an HTTP-cache
 *  hit for whichever comes second): a zero-length entry is a brick whose every code is 0. */
export async function fetchDustOccupancy(
  device: GPUDevice,
  binBaseName: string,
  dataBoxDims: Readonly<Vec3>,
  signal: AbortSignal,
): Promise<DustOccupancy> {
  // The march maps the stored box's [0,1]³ straight onto the brick grid.
  if (dataBoxDims.some((d) => d % VOLUME_BRICK_EDGE !== 0)) {
    throw new Error(`${binBaseName}: a ${dataBoxDims.join('x')} box is not whole bricks`);
  }
  const url = dataUrl(
    volumeBrickArchivePath(binBaseName, pickVolumePyramidFormat(device.features).format),
  );
  const res = await fetch(url, { signal });
  if (!res.ok) throw new HttpError(res.status, url);
  const index = decodeArchiveIndex(new Uint8Array(await res.arrayBuffer()));
  const grid = dataBoxDims.map((d) => d / VOLUME_BRICK_EDGE) as Vec3;
  // A brick the index lacks counts as dust: skipping it could drop some.
  const codes = bakeDustOccupancy((b) => findArchiveEntry(index, b)?.length === 0, grid);
  return { grid, codes };
}
