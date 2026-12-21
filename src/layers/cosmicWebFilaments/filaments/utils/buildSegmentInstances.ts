/**
 * buildSegmentInstances — the CPU-side packing step of the filament renderer: a `FilamentCloud`
 * (strip-of-polyline storage, as decoded from `filaments.bin`) flattened into one column per
 * `FilamentSegment` field (`filaments/io.wesl`), one row per segment the instanced-quad line
 * pipeline draws. Pure arithmetic over typed arrays, so it is tested without a device.
 *
 * ### The strip contract
 *
 * A cloud stores N polyline strips back-to-back in one vertex array, with
 * `stripOffsets[s] .. stripOffsets[s+1]` delimiting strip `s`. Segments exist only *within* a
 * strip: the last vertex of strip `s` must never pair with the first of `s + 1`, which is why
 * the inner loop stops at `hi - 1` rather than walking the array linearly. That also gives the
 * segment count in closed form: summing `(verts - 1)` over strips is `totalVerts - stripCount`.
 */

import type { FilamentCloud } from '../../@types/FilamentCloud';
import type { FilamentSegmentColumns } from '../@types/FilamentSegmentColumns';

/** One instance per consecutive (v_i, v_{i+1}) pair within each strip. */
export function buildSegmentInstances(cloud: FilamentCloud): FilamentSegmentColumns {
  // Total segment count = sum over strips of (verts - 1) = totalVerts - stripCount.
  const segmentCount = Math.max(0, cloud.vertexCount - cloud.stripCount);
  const startPos = new Float32Array(segmentCount * 3);
  const startDensity = new Float32Array(segmentCount);
  const endPos = new Float32Array(segmentCount * 3);
  const endDensity = new Float32Array(segmentCount);

  let row = 0;
  for (let s = 0; s < cloud.stripCount; s++) {
    const lo = cloud.stripOffsets[s]!;
    const hi = cloud.stripOffsets[s + 1]!;
    for (let v = lo; v < hi - 1; v++, row++) {
      const a = v * 4;
      const b = (v + 1) * 4;
      for (let k = 0; k < 3; k++) {
        startPos[row * 3 + k] = cloud.vertices[a + k]!;
        endPos[row * 3 + k] = cloud.vertices[b + k]!;
      }
      startDensity[row] = cloud.vertices[a + 3]!;
      endDensity[row] = cloud.vertices[b + 3]!;
    }
  }
  return { segmentCount, startPos, startDensity, endPos, endDensity };
}
