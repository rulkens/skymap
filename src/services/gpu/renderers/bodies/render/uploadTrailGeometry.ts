import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SampledTrail } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTrailGeometry } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrailGeometry';
import type { SampledTrailDef } from '../@types/SampledTrailDef';
import { writeVertices } from '../../../../../utils/gpu/writeVertices';
import { writeHiLoColumns } from '../../../../../utils/math/writeHiLoColumns';
import { ensureBufferBytes } from '../../../resources/ensureBufferBytes';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from './layouts/sampledTrailVertexLayout';
import type { TrailGeometryUpload } from '../@types/TrailGeometryUpload';

/**
 * Puts every piece of `tracks` (the Sun trail and each planet stay, hi/lo split) in the renderer's
 * one track buffer, growing it to fit, and returns where each piece starts. Pass the previous
 * result as `last`: while `tracks` is the array it came from, nothing is uploaded and `last` is
 * returned.
 */
export function uploadTrailGeometry(
  trails: Ready<SampledTrailDef>,
  tracks: readonly SampledTrail[],
  last: TrailGeometryUpload | null,
): TrailGeometryUpload {
  const { device, resources } = trails;
  if (last?.tracks === tracks) return last;

  const pieces = tracks.flatMap((t) => [t.whole, ...t.near.map((n) => n.piece)]);
  const firstVertex = new Map<SampledTrailGeometry, number>();
  const total = pieces.reduce((sum, p) => sum + p.relMpc.length / 3, 0);
  const aHi = new Float32Array(total * 3);
  const aLo = new Float32Array(total * 3);
  let at = 0;
  for (const piece of pieces) {
    const n = piece.relMpc.length / 3;
    firstVertex.set(piece, at);
    for (let i = 0; i < n; i++) writeHiLoColumns(piece.relMpc, 3 * i, aHi, aLo, at + i);
    at += n;
  }
  const layout = SAMPLED_TRAIL_VERTEX_LAYOUT[0];
  const buffer = ensureBufferBytes(device, resources.geometry, total * layout.arrayStride);
  if (total > 0) writeVertices(device, buffer, layout, { aHi, aLo }, total);
  return { tracks, firstVertex };
}
