import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SampledTrail } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTrailGeometry } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrailGeometry';
import type { SampledTrailDef } from '../@types/SampledTrailDef';
import { writeHiLoVertex } from '../../../../../utils/math/writeHiLoVertex';
import { SAMPLED_TRAIL_MAX_VERTICES } from '../data/sampledTrailMaxVertices';
import { trailGeometryUploads } from '../utils/trailGeometryUploads';

/**
 * Put every piece of `tracks` (the Sun trail and each planet stay, hi/lo split) in the renderer's
 * one track buffer. A no-op while `tracks` is the array already uploaded; a new array uploads again.
 */
export function uploadTrailGeometry(
  trails: Ready<SampledTrailDef>,
  tracks: readonly SampledTrail[],
): void {
  const { device, resources } = trails;
  if (trailGeometryUploads.get(resources.geometry)?.tracks === tracks) return;

  const pieces = tracks.flatMap((t) => [t.whole, ...t.near.map((n) => n.piece)]);
  const firstVertex = new Map<SampledTrailGeometry, number>();
  const total = pieces.reduce((sum, p) => sum + p.relMpc.length / 3, 0);
  const data = new Float32Array(Math.min(total, SAMPLED_TRAIL_MAX_VERTICES) * 6);
  let at = 0;
  for (const piece of pieces) {
    const n = piece.relMpc.length / 3;
    if (at + n > SAMPLED_TRAIL_MAX_VERTICES) {
      console.warn(
        `uploadTrailGeometry: track buffer full (${SAMPLED_TRAIL_MAX_VERTICES} vertices)`,
      );
      break;
    }
    firstVertex.set(piece, at);
    for (let i = 0; i < n; i++) writeHiLoVertex(piece.relMpc, 3 * i, data, 6 * (at + i));
    at += n;
  }
  if (at > 0) device.queue.writeBuffer(resources.geometry, 0, data, 0, at * 6);
  trailGeometryUploads.set(resources.geometry, { tracks, firstVertex });
}
