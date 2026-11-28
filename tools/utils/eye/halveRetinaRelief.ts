/**
 * The retina relief (RGBA8, `size`² straight alpha) at half size by 2x2 means. R (oxygenation
 * share) and alpha (height) are linear data, averaged as is. G B are a unit normal's x y in the
 * tangent frame, `(byte - 128) / 127 * normalScale` (retinaMaterial.py): averaged as full
 * vectors and renormalised, since a mean of unit vectors is shorter and would flatten the relief.
 */
export function halveRetinaRelief(rgba: Uint8Array, size: number, normalScale: number): Buffer {
  const half = size / 2;
  const out = Buffer.alloc(half * half * 4);
  const decode = (byte: number) => ((byte - 128) / 127) * normalScale;
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const taps = [0, 1, size, size + 1].map((step) => (2 * y * size + 2 * x + step) * 4);
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const at of taps) {
        const tx = decode(rgba[at + 1]!);
        const ty = decode(rgba[at + 2]!);
        nx += tx;
        ny += ty;
        nz += Math.sqrt(Math.max(0, 1 - tx * tx - ty * ty));
      }
      const length = Math.hypot(nx, ny, nz);
      const encode = (n: number) =>
        Math.min(255, Math.max(1, Math.round(128 + (n / length / normalScale) * 127)));
      const to = (y * half + x) * 4;
      out[to] = Math.round(taps.reduce((sum, at) => sum + rgba[at]!, 0) / 4);
      out[to + 1] = encode(nx);
      out[to + 2] = encode(ny);
      out[to + 3] = Math.round(taps.reduce((sum, at) => sum + rgba[at + 3]!, 0) / 4);
    }
  }
  return out;
}
