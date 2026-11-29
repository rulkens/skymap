import type { ChromatinCube } from '../@types/ChromatinCube';
import {
  CHROMATIN_CHUNK_FLOATS,
  CHROMATIN_CUBE_BAKE_SCRIPT,
  CHROMATIN_CUBE_MAGIC,
  CHROMATIN_CUBE_VERSION,
  CHROMATIN_DNA_END_FLOATS,
  CHROMATIN_HEADER_BYTES,
  CHROMATIN_ITEM_WORDS,
  CHROMATIN_KIND_FLOATS,
} from '../data/chromatinCube.constants';

/** The baked chromatin cube's sections as views into `bytes`; a wrong magic, version or length
 * throws, so a stale bake never draws as garbage. */
export function parseChromatinCube(bytes: ArrayBuffer): ChromatinCube {
  const view = new DataView(bytes);
  if (
    bytes.byteLength < CHROMATIN_HEADER_BYTES ||
    view.getUint32(0, true) !== CHROMATIN_CUBE_MAGIC
  ) {
    throw new Error('parseChromatinCube: not a chromatin cube');
  }
  const version = view.getUint32(4, true);
  if (version !== CHROMATIN_CUBE_VERSION) {
    throw new Error(
      `parseChromatinCube: version ${version}, expected ${CHROMATIN_CUBE_VERSION}: re-bake it with ${CHROMATIN_CUBE_BAKE_SCRIPT}`,
    );
  }
  const cubeNm = view.getFloat32(8, true);
  const chunkItems = view.getUint32(12, true);
  const chunkCount = view.getUint32(16, true);
  const kindCount = view.getUint32(20, true);
  const kindsAt = CHROMATIN_HEADER_BYTES;
  const dnaEndsAt = kindsAt + kindCount * CHROMATIN_KIND_FLOATS * 4;
  const chunksAt = dnaEndsAt + CHROMATIN_DNA_END_FLOATS * 4;
  const itemsAt = chunksAt + chunkCount * CHROMATIN_CHUNK_FLOATS * 4;
  const itemWords = chunkCount * chunkItems * CHROMATIN_ITEM_WORDS;
  if (bytes.byteLength !== itemsAt + itemWords * 4) {
    throw new Error(
      `parseChromatinCube: ${bytes.byteLength} bytes, expected ${itemsAt + itemWords * 4}`,
    );
  }
  return {
    cubeNm,
    chunkItems,
    chunkCount,
    kinds: new Float32Array(bytes, kindsAt, kindCount * CHROMATIN_KIND_FLOATS),
    dnaEnds: new Float32Array(bytes, dnaEndsAt, CHROMATIN_DNA_END_FLOATS),
    chunks: new Float32Array(bytes, chunksAt, chunkCount * CHROMATIN_CHUNK_FLOATS),
    items: new Uint32Array(bytes, itemsAt, itemWords),
  };
}
