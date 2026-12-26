import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';
import type { ProceduralDiskInstance } from '../@types/ProceduralDiskInstance';
import type { BufferSlot } from '../../../../../@types/rendering/resources/BufferSlot';
import type { ColumnPool } from '../../../../../@types/rendering/resources/ColumnPool';
import { packSelection } from '../../../../../data/selectionEncoding';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { columnsFor } from '../../../../../services/gpu/resources/columnsFor';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { PROCEDURAL_DISK_COLUMNS } from '../data/proceduralDiskColumns.constants';
import { PROCEDURAL_DISK_VERTEX_LAYOUT } from '../render/layouts/proceduralDiskVertexLayout';

/** Uploads `instances` into the grown-on-demand `slot` buffer and returns it. */
export function uploadProceduralInstances(
  device: GPUDevice,
  slot: BufferSlot,
  pool: ColumnPool<typeof PROCEDURAL_DISK_COLUMNS>,
  instances: ReadonlyArray<ProceduralDiskInstance>,
  pickCodeOf: (source: GalaxyCatalogId) => number,
): GPUBuffer {
  const n = instances.length;
  const columns = columnsFor(device, pool, n);
  const { posSize, orientation, pickId, extras } = columns;
  for (let i = 0; i < n; i++) {
    const ins = instances[i]!;
    posSize[4 * i] = ins.x;
    posSize[4 * i + 1] = ins.y;
    posSize[4 * i + 2] = ins.z;
    posSize[4 * i + 3] = ins.sizeWorldMpc;
    orientation[2 * i] = ins.axisRatio;
    orientation[2 * i + 1] = ins.positionAngleDeg;
    pickId[i] = packSelection(pickCodeOf(ins.source), ins.localIdx);
    extras[4 * i] = ins.colourIndex;
    extras[4 * i + 1] = ins.crossfadeAlpha;
    extras[4 * i + 2] = ins.procFadeOut;
    // Effective surface-brightness amplitude, pre-scaled per frame; the pick fragment ignores it.
    extras[4 * i + 3] = ins.sbAmp;
  }
  const buffer = ensureBufferBytes(device, slot, n * PROCEDURAL_DISK_VERTEX_LAYOUT.arrayStride);
  writeVertices(device, buffer, PROCEDURAL_DISK_VERTEX_LAYOUT, columns, n);
  return buffer;
}
