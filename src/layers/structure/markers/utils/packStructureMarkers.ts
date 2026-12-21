import type { StructureMarkerBatch } from '../@types/StructureMarkerBatch';
import type { StructureMarkerDescriptor } from '../@types/StructureMarkerDescriptor';
import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ColumnPool } from '../../../../@types/rendering/resources/ColumnPool';
import type { StructureMarkerRecordColumns } from '../@types/StructureMarkerRecordColumns';
import { columnsFor } from '../../../../services/gpu/resources/columnsFor';
import { MARKER_VERTEX_BUFFERS } from '../render/layouts/structureMarkerVertexLayout';

const LAYOUT = MARKER_VERTEX_BUFFERS[0];

/**
 * Partition `descriptors` by category into the pool's records array, returned (order kept within a
 * category, growing the pool to fit: truncating would drop whole categories and desync the pick index), packed
 * relative to `camPos`. Positions subtract in f64 BEFORE the f32 write narrows them, or a
 * nearby marker would quantise onto a coarse grid.
 */
export function packStructureMarkers(
  device: GPUDevice,
  pool: ColumnPool<StructureMarkerRecordColumns>,
  batch: StructureMarkerBatch,
  descriptors: readonly StructureMarkerDescriptor[],
  camPos: Readonly<Vec3>,
): Float32Array {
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
  const staging = columnsFor(device, pool, acc).records;
  const stride = LAYOUT.arrayStride >> 2;
  const { fields } = LAYOUT.record;
  const positionAt = fields.positionAndRadius!.offset >> 2;
  const haloAt = fields.haloColorAndAlpha!.offset >> 2;
  const ringAt = fields.ringColorAndAlpha!.offset >> 2;
  const pickableAt = fields.pickable!.offset >> 2;

  const cursor: Record<StructureId, number> = { ...offsets };
  for (const d of descriptors) {
    if (!owned.has(d.category)) continue;
    const w = cursor[d.category]++ * stride;
    const { worldPos, haloColor: h, ringColor: r } = d;
    staging[w + positionAt] = worldPos[0] - camPos[0];
    staging[w + positionAt + 1] = worldPos[1] - camPos[1];
    staging[w + positionAt + 2] = worldPos[2] - camPos[2];
    staging[w + positionAt + 3] = d.radiusMpc;
    staging[w + haloAt] = h[0];
    staging[w + haloAt + 1] = h[1];
    staging[w + haloAt + 2] = h[2];
    staging[w + haloAt + 3] = h[3];
    staging[w + ringAt] = r[0];
    staging[w + ringAt + 1] = r[1];
    staging[w + ringAt + 2] = r[2];
    staging[w + ringAt + 3] = r[3];
    staging[w + pickableAt] = d.pickable ? 1 : 0;
    batch.total++;
  }
  return staging;
}
