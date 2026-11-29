import type { ChromatinCube } from '../../../@types/chromatin/ChromatinCube';
import { CHROMATIN_CHUNK_FLOATS } from '../data/chromatinCube.constants';

/** The cube's chunks in rising thinning offset: a tile keeping under one item a chunk draws the
 * first of these whose offset passes, so its draw is a prefix (`planChromatinDraw`, item.wesl). */
export function chunksByOffset(cube: ChromatinCube): Uint32Array {
  const offset = (c: number) => cube.chunks[c * CHROMATIN_CHUNK_FLOATS + 3]!;
  return Uint32Array.from({ length: cube.chunkCount }, (_, c) => c).sort(
    (a, b) => offset(a) - offset(b),
  );
}
