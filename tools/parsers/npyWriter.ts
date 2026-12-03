/**
 * NumPy v1.0 .npy writer — the write-side mirror of `readNpy`
 * (tools/parsers/npyReader.ts:34). Produces exactly the subset that
 * reader accepts: C-order, little-endian, dtype '<f2' | '<f4' | '<f8'.
 *
 * Format spec: https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html
 */

import { npyHeaderBytes } from './npyHeaderBytes';

export function writeNpy(
  values: Uint16Array | Float32Array | Float64Array,
  shape: readonly number[],
  dtype: '<f2' | '<f4' | '<f8',
): ArrayBuffer {
  const expectedCount = shape.reduce((a, b) => a * b, 1);
  if (values.length !== expectedCount) {
    throw new Error(
      `writeNpy: values.length (${values.length}) does not match shape ${shape.join('x')} (expected ${expectedCount})`,
    );
  }
  const bytesPerElement = dtype === '<f2' ? 2 : dtype === '<f4' ? 4 : 8;
  const header = npyHeaderBytes(shape, dtype);
  const dataStart = header.length;

  const dataBytes = values.length * bytesPerElement;
  const buf = new ArrayBuffer(dataStart + dataBytes);
  const u8 = new Uint8Array(buf);
  u8.set(header);

  if (dtype === '<f2') {
    new Uint16Array(buf, dataStart, values.length).set(values as Uint16Array);
  } else if (dtype === '<f4') {
    new Float32Array(buf, dataStart, values.length).set(values as Float32Array);
  } else {
    new Float64Array(buf, dataStart, values.length).set(values as Float64Array);
  }
  return buf;
}
