import type { GlbChunks } from '../../@types/geometry/GlbChunks';
import type { GlbDocument } from '../../@types/geometry/GlbDocument';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

/** A GLB's JSON document and its binary chunk, for `readGlbAccessor`; `who` names the caller in errors. */
export function readGlbChunks(bytes: ArrayBuffer, who: string): GlbChunks {
  const header = new DataView(bytes);
  if (bytes.byteLength < HEADER_BYTES || header.getUint32(0, true) !== GLB_MAGIC) {
    throw new Error(`${who}: not a GLB`);
  }
  const jsonLength = header.getUint32(HEADER_BYTES, true);
  if (header.getUint32(HEADER_BYTES + 4, true) !== CHUNK_JSON) {
    throw new Error(`${who}: no JSON chunk`);
  }
  const jsonStart = HEADER_BYTES + CHUNK_HEADER_BYTES;
  const doc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, jsonStart, jsonLength)),
  ) as GlbDocument;
  const binHeader = jsonStart + jsonLength;
  if (header.getUint32(binHeader + 4, true) !== CHUNK_BIN) throw new Error(`${who}: no BIN chunk`);
  const bin = new Uint8Array(
    bytes,
    binHeader + CHUNK_HEADER_BYTES,
    header.getUint32(binHeader, true),
  );
  return { doc, bin };
}
