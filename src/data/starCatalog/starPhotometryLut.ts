/**
 * Star photometry LUT — the frozen absolute-magnitude and BP-RP colour windows, and the
 * quantizers between a value and its small integer bin. The v2 star octree stores absMag and
 * colour as bin centres (`starOctreeFamily` columns q0/q1); `tools/stars-rs` copies these
 * constants and names this file as their source.
 */

/**
 * ── Magnitude / colour LUT windows (frozen constants) ─────────────────────
 *
 * Absolute magnitude and BP-RP colour are quantized to small integer LUT
 * indices packed into each record. The windows below are *astrophysically
 * motivated*, chosen to bracket the real stellar population the catalog
 * ships: the bright-blue end covers hot O stars and white dwarfs, and the
 * faint-red end reaches the late-M dwarfs of the Gaia Catalogue of Nearby
 * Stars. The absolute-magnitude span is fixed at `128 x 0.19 = 24.32` mag,
 * so `STAR_ABSMAG_MIN = -6.0` sets a ceiling of `+18.32`.
 *
 * These endpoints were *intended* to be measured from the fetched Gaia +
 * GCNS + Hipparcos distribution; that fetch is deferred, so the plan's
 * starting windows are frozen here verbatim. They are not a guess left
 * unchecked: at encode time the build pipeline runs a counted-clamp log
 * that counts every value saturating against these endpoints. A window
 * that is too narrow surfaces as a loud clamp count against the real
 * data — a wrong endpoint is caught, not silently saturated — which is
 * exactly why the quantizers below clamp rather than reject: the caller
 * compares its inputs against these constants and reports, the quantizer
 * stays a pure total function.
 */

/** Absolute-magnitude LUT resolution — 7-bit index (0..127). */
export const STAR_ABSMAG_LEVELS = 128;

/** Absolute-magnitude LUT step in mag/level: `128 x 0.19 = 24.32` mag span. */
export const STAR_ABSMAG_STEP = 0.19;

/** Absolute-magnitude window floor; ceiling is `MIN + LEVELS x STEP = +18.32`. */
export const STAR_ABSMAG_MIN = -6.0;

/** BP-RP colour LUT resolution — 6-bit index (0..63). */
export const STAR_COLORIDX_LEVELS = 64;

/** BP-RP colour window floor (bluest bin edge). */
export const STAR_COLORIDX_MIN = -0.6;

/** BP-RP colour window ceiling (reddest bin edge). */
const STAR_COLORIDX_MAX = 4.4;

/** Width of one BP-RP colour bin, derived from the frozen window. */
export const STAR_COLORIDX_STEP = (STAR_COLORIDX_MAX - STAR_COLORIDX_MIN) / STAR_COLORIDX_LEVELS;

/**
 * Clamp `value` into the inclusive integer range `[0, maxIndex]`.
 * Out-of-range inputs saturate at the endpoints — the caller (encode
 * time) is responsible for counting saturations against the frozen
 * windows, so the quantizer itself stays a pure total function.
 */
function clampIndex(value: number, maxIndex: number): number {
  if (value < 0) return 0;
  if (value > maxIndex) return maxIndex;
  return value;
}

/** Quantize an absolute magnitude to its 7-bit LUT index (clamped 0..127). */
export function absMagToLutIndex(absMag: number): number {
  const i = Math.floor((absMag - STAR_ABSMAG_MIN) / STAR_ABSMAG_STEP);
  return clampIndex(i, STAR_ABSMAG_LEVELS - 1);
}

/** Dequantize a 7-bit magnitude index to its bin *centre* in mag. */
export function lutIndexToAbsMag(i: number): number {
  return STAR_ABSMAG_MIN + (i + 0.5) * STAR_ABSMAG_STEP;
}

/** Quantize a BP-RP colour to its 6-bit LUT index (clamped 0..63). */
export function bpRpToColorIdx(bpRp: number): number {
  const i = Math.floor((bpRp - STAR_COLORIDX_MIN) / STAR_COLORIDX_STEP);
  return clampIndex(i, STAR_COLORIDX_LEVELS - 1);
}

/** Dequantize a 6-bit colour index to its bin *centre* in BP-RP. */
export function colorIdxToBpRp(i: number): number {
  return STAR_COLORIDX_MIN + (i + 0.5) * STAR_COLORIDX_STEP;
}
