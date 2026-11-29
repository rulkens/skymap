/** A 32-bit hash of three integers: lib/util.wesl's integerHash3 word (three odd multiplies, then
 * its two xor-shift rounds), as an unsigned integer. */
export function integerHash3(x: number, y: number, z: number): number {
  let word = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, -2048144777)) | 0;
  word = Math.imul(word ^ (word >>> 13), 1274126177);
  return (word ^ (word >>> 16)) >>> 0;
}
