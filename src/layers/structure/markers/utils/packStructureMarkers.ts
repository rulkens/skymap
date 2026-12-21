import type { StructureMarkerBatch } from '../@types/StructureMarkerBatch';
import type { StructureMarkerDescriptor } from '../@types/StructureMarkerDescriptor';
import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ColumnPool } from '../../../../@types/rendering/resources/ColumnPool';
import type { ScratchColumns } from '../../../../@types/rendering/resources/ScratchColumns';
import { columnsFor } from '../../../../services/gpu/resources/columnsFor';
import type { MARKER_COLUMNS } from '../data/structureMarkerColumns.constants';

/**
 * Partition `descriptors` by category into the pool's columns, returned (order kept within a category, growing
 * the columns to fit: truncating would drop whole categories and desync the pick index), packed
 * relative to `camPos`. Positions subtract in f64 BEFORE the f32 write narrows them, or a
 * nearby marker would quantise onto a coarse grid.
 */
export function packStructureMarkers(
  device: GPUDevice,
  pool: ColumnPool<typeof MARKER_COLUMNS>,
  batch: StructureMarkerBatch,
  descriptors: readonly StructureMarkerDescriptor[],
  camPos: Readonly<Vec3>,
): ScratchColumns<typeof MARKER_COLUMNS> {
  const { categories, owned, counts, offsets } = batch;
  batch.eye[0] = camPos[0];
  batch.eye[1] = camPos[1];
  batch.eye[2] = camPos[2];
  batch.total = 0;
  for (const c of categories) counts[c] = 0;
  for (const d of descriptors) if (owned.has(d.category)) counts[d.category]++;

  let acc = 0;
  for (const c of categories) {
    offsets[c] = acc;
    acc += counts[c];
  }
  const columns = columnsFor(device, pool, acc);

  const cursor: Record<StructureId, number> = { ...offsets };
  const { positionAndRadius, haloColorAndAlpha, ringColorAndAlpha, pickable } = columns;
  for (const d of descriptors) {
    if (!owned.has(d.category)) continue;
    const row = cursor[d.category]++;
    const at = row * 4;
    positionAndRadius[at] = d.worldPos[0] - camPos[0];
    positionAndRadius[at + 1] = d.worldPos[1] - camPos[1];
    positionAndRadius[at + 2] = d.worldPos[2] - camPos[2];
    positionAndRadius[at + 3] = d.radiusMpc;
    haloColorAndAlpha.set(d.haloColor, at);
    ringColorAndAlpha.set(d.ringColor, at);
    pickable[row] = d.pickable ? 1 : 0;
    batch.total++;
  }
  return columns;
}
