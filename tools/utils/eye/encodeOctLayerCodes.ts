/** OCT boundary depths (scan rows, fractional) as uint16 codes, `codesPerRow` codes per row. */
export function encodeOctLayerCodes(rows: ArrayLike<number>, codesPerRow: number): Uint16Array {
  const codes = new Uint16Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const code = Math.round(rows[i]! * codesPerRow);
    if (!(code >= 0 && code <= 0xffff)) {
      throw new Error(`encodeOctLayerCodes: row ${rows[i]} at ${i} leaves the 16-bit range`);
    }
    codes[i] = code;
  }
  return codes;
}
