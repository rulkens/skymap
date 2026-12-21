/**
 * Dense enough for the fragment's 2-tap lerp to look smooth near the critical impact
 * parameter; quadrature is cheap CPU-side, so no reason to skimp.
 */
export const LUT_SAMPLE_COUNT = 512;

/** 1000 rad: finite, and far beyond any bend angle the LUT can produce. */
export const CAPTURE_SENTINEL_RAD = 1000;
