import { closeSync, openSync, writeSync } from 'node:fs';
import { npyHeaderBytes } from '../../parsers/npyHeaderBytes';

const CHUNK_BYTES = 2 ** 27;

/** Writes an f32 `.npy` header-first, then the data in 128 MiB positioned writes
 *  (`writeFileSync` refuses a buffer over 2 GiB). Returns the file size in bytes. */
export function writeNpyF32(path: string, data: Float32Array, shape: readonly number[]): number {
  const header = npyHeaderBytes(shape, '<f4');
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const fd = openSync(path, 'w');
  try {
    let at = 0;
    const put = (chunk: Uint8Array) => {
      for (let done = 0; done < chunk.length; ) {
        done += writeSync(fd, chunk, done, chunk.length - done, at + done);
      }
      at += chunk.length;
    };
    put(header);
    for (let i = 0; i < bytes.length; i += CHUNK_BYTES) {
      put(bytes.subarray(i, Math.min(i + CHUNK_BYTES, bytes.length)));
    }
    return at;
  } finally {
    closeSync(fd);
  }
}
