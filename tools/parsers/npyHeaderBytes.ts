/**
 * The `.npy` v1.0 preamble + header dict for a C-order array, padded so the data starts on a
 * 64-byte boundary. Split from `writeNpy` so a file too big for one ArrayBuffer can be written
 * header-first, data in chunks.
 */

const MAGIC = [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59];

export function npyHeaderBytes(shape: readonly number[], dtype: '<f2' | '<f4' | '<f8'): Uint8Array {
  const headerDict = `{'descr': '${dtype}', 'fortran_order': False, 'shape': (${shape.join(', ')}${shape.length === 1 ? ',' : ''}), }`;
  // NumPy wants the data start (10 + headerLen) on a 64-byte boundary (mmap-friendly for
  // third-party readers); pad the dict with spaces and a trailing newline.
  const unpadded = 10 + headerDict.length + 1;
  const dataStart = unpadded + ((64 - (unpadded % 64)) % 64);
  const headerLen = dataStart - 10;
  const headerStr = headerDict + ' '.repeat(headerLen - headerDict.length - 1) + '\n';

  const out = new Uint8Array(dataStart);
  out.set(MAGIC);
  out[6] = 1; // major version
  out[7] = 0; // minor version
  new DataView(out.buffer).setUint16(8, headerLen, true);
  for (let i = 0; i < headerStr.length; i++) out[10 + i] = headerStr.charCodeAt(i);
  return out;
}
