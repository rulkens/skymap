/**
 * buildConstellationInstances — flattens a `ConstellationsArtifact` into one column per
 * `ConstellationSegment` field (`constellations/io.wesl`), one row per segment across all figures.
 * Parsecs → Mpc conversion happens here through the single `SCALE_UNITS.PC_TO_MPC` source, not in
 * the shader — the vertex stage stays a plain geometry shader receiving world Mpc, like every
 * other world-space renderer.
 */

import type { ConstellationsArtifact } from '../@types/ConstellationsArtifact';
import type { ConstellationInstances } from '../@types/ConstellationInstances';
import { SCALE_UNITS } from '../../../../data/scaleUnits';

export function buildConstellationInstances(
  artifact: ConstellationsArtifact,
): ConstellationInstances {
  const pcToMpc = SCALE_UNITS.PC_TO_MPC;

  let segmentCount = 0;
  for (const figure of artifact.constellations) segmentCount += figure.segments.length;

  const aWorld = new Float32Array(segmentCount * 3);
  const bWorld = new Float32Array(segmentCount * 3);
  const aAppMag = new Float32Array(segmentCount);
  const bAppMag = new Float32Array(segmentCount);
  let row = 0;
  for (const figure of artifact.constellations) {
    for (const seg of figure.segments) {
      for (let k = 0; k < 3; k++) {
        aWorld[row * 3 + k] = seg.aPc[k]! * pcToMpc;
        bWorld[row * 3 + k] = seg.bPc[k]! * pcToMpc;
      }
      aAppMag[row] = seg.aAppMag;
      bAppMag[row] = seg.bAppMag;
      row++;
    }
  }

  return { aWorld, aAppMag, bWorld, bAppMag, segmentCount };
}
