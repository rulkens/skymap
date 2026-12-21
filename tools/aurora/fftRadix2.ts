/** fftRadix2 — in-place complex FFT of a power-of-two length; the inverse divides by the length. */

export function fftRadix2(real: Float64Array, imaginary: Float64Array, inverse: boolean): void {
  const length = real.length;
  if ((length & (length - 1)) !== 0) throw new Error(`fftRadix2: length ${length} is not 2^n`);
  for (let index = 1, reversed = 0; index < length; index += 1) {
    let bit = length >> 1;
    for (; reversed & bit; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    if (index < reversed) {
      [real[index], real[reversed]] = [real[reversed]!, real[index]!];
      [imaginary[index], imaginary[reversed]] = [imaginary[reversed]!, imaginary[index]!];
    }
  }
  for (let span = 2; span <= length; span <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / span;
    for (let offset = 0; offset < span / 2; offset += 1) {
      const cos = Math.cos(angle * offset);
      const sin = Math.sin(angle * offset);
      for (let start = 0; start < length; start += span) {
        const low = start + offset;
        const high = low + span / 2;
        const turnedReal = real[high]! * cos - imaginary[high]! * sin;
        const turnedImaginary = real[high]! * sin + imaginary[high]! * cos;
        real[high] = real[low]! - turnedReal;
        imaginary[high] = imaginary[low]! - turnedImaginary;
        real[low] = real[low]! + turnedReal;
        imaginary[low] = imaginary[low]! + turnedImaginary;
      }
    }
  }
  if (inverse) {
    for (let index = 0; index < length; index += 1) {
      real[index] = real[index]! / length;
      imaginary[index] = imaginary[index]! / length;
    }
  }
}
