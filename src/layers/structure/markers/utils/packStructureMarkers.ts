import type { StructureMarkerBatch } from '../@types/StructureMarkerBatch';
import type { StructureMarkerDescriptor } from '../@types/StructureMarkerDescriptor';
import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import {
  MARKER_INSTANCE_FLOATS,
  MARKER_PICKABLE_FLOAT,
} from '../data/structureMarkerInstance.constants';

/**
 * Partition `descriptors` by category into `batch.cpu` (order kept within a category, growing
 * the array to fit: truncating would drop whole categories and desync the pick index), packed
 * relative to `camPos`. Positions subtract in f64 BEFORE the f32 write narrows them, or a
 * nearby marker would quantise onto a coarse grid.
 */
export function packStructureMarkers(
  batch: StructureMarkerBatch,
  descriptors: readonly StructureMarkerDescriptor[],
  camPos: Readonly<Vec3>,
): void {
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
  if (batch.cpu.length < acc * MARKER_INSTANCE_FLOATS) {
    let floats = batch.cpu.length;
    while (floats < acc * MARKER_INSTANCE_FLOATS) floats *= 2;
    batch.cpu = new Float32Array(floats);
  }

  const cursor: Record<StructureId, number> = { ...offsets };
  const out = batch.cpu;
  for (const d of descriptors) {
    if (!owned.has(d.category)) continue;
    const base = cursor[d.category]++ * MARKER_INSTANCE_FLOATS;
    out[base] = d.worldPos[0] - camPos[0];
    out[base + 1] = d.worldPos[1] - camPos[1];
    out[base + 2] = d.worldPos[2] - camPos[2];
    out[base + 3] = d.radiusMpc;
    out.set(d.haloColor, base + 4);
    out.set(d.ringColor, base + 8);
    out[base + MARKER_PICKABLE_FLOAT] = d.pickable ? 1 : 0;
    batch.total++;
  }
}
