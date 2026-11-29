import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellItem } from '../../../@types/anatomy/CellItem';
import { CELL_ANCHOR_BAND_UM, CELL_ANCHOR_BANDS_MAX } from '../data/anatomy.constants';
import { boundingSphereOf } from './boundingSphereOf';
import { outermostVertexAlong } from './outermostVertexAlong';
import { vertexAnchor } from './vertexAnchor';

const AXES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

/** Candidates spread over a named thing, so one faces any camera and one lies in any stretch of a
 * long process: its vertices cut into bands (CELL_ANCHOR_BAND_UM) by distance from the file's origin
 * (the ganglion nucleus), and in each band the outermost one from the band's centroid facing ±x,
 * ±y and ±z (`outermostVertexAlong`); all sized by the whole thing's sphere. Unbanded, one band:
 * six per item, for a name whose leader may end anywhere on it (the cone). */
export function extremeAnchorsOf(items: readonly CellItem[], banded = true): CellAnchor[] {
  if (items.every(({ vertices }) => vertices.length === 0)) return [];
  const { radius } = boundingSphereOf(items);
  return items.flatMap(({ part, vertices }) => {
    const p = part.mesh.positions;
    const reach = Float64Array.from(vertices, (v) =>
      Math.hypot(p[3 * v]!, p[3 * v + 1]!, p[3 * v + 2]!),
    );
    const near = reach.reduce((a, b) => Math.min(a, b), Infinity);
    const far = reach.reduce((a, b) => Math.max(a, b), -Infinity);
    const picked = new Set<number>();
    const bands = banded
      ? Math.min(CELL_ANCHOR_BANDS_MAX, Math.max(1, Math.ceil((far - near) / CELL_ANCHOR_BAND_UM)))
      : 1;
    for (let band = 0; band < bands; band++) {
      const [from, to] = [band, band + 1].map((k) => near + ((far - near) * k) / bands);
      const inBand = vertices.filter(
        (_, k) => reach[k]! >= from! && (reach[k]! < to! || band === bands - 1),
      );
      if (inBand.length === 0) continue;
      const { centre } = boundingSphereOf([{ part, vertices: inBand }]);
      for (const axis of AXES) {
        const v = outermostVertexAlong(part, inBand, axis, centre);
        if (v !== null) picked.add(v);
      }
    }
    return [...picked].map((v) => vertexAnchor(part, v, radius));
  });
}
