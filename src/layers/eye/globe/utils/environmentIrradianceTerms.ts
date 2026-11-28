/**
 * The irradiance E(n) of 9 radiance SH coefficients (Ramamoorthi and Hanrahan 2001; the formula in
 * packages/eye-bench/scripts/README.md) regrouped as one RGB weight per polynomial term, times
 * `scale`: 9 vec4s (rgb, 0) for the terms 1, x, y, z, xy, xz, yz, 3z² - 1, x² - y², the order
 * `envIrradiance` in eye/light.wesl sums them in. The README's constant -0.247708 L20 folds into
 * the 3z² - 1 term (0.743125 = 3 · 0.247708).
 */
export function environmentIrradianceTerms(
  shRadiance: readonly (readonly [number, number, number])[],
  scale: number,
): Float32Array {
  // [SH index, weight] per term; SH index l*l + l + m.
  const terms: readonly (readonly [number, number])[] = [
    [0, 0.886227],
    [3, 2 * 0.511664],
    [1, 2 * 0.511664],
    [2, 2 * 0.511664],
    [4, 2 * 0.429043],
    [7, 2 * 0.429043],
    [5, 2 * 0.429043],
    [6, 0.247708],
    [8, 0.429043],
  ];
  const out = new Float32Array(terms.length * 4);
  terms.forEach(([index, weight], term) => {
    const rgb = shRadiance[index]!;
    for (let channel = 0; channel < 3; channel++) {
      out[term * 4 + channel] = rgb[channel]! * weight * scale;
    }
  });
  return out;
}
