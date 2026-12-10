// Most steps whose trace decay may be owed before a flush (traceScale, createMcpmHarness).
// f16 headroom: 0.99^-64 = 1.90, so a trace peaking near 4e3 stores at most ~7.6e3, 8x under
// f16's 65504. Reads (2 draws/s, a histogram every 20 steps) flush far sooner most of the time.
export const MAX_OWED_TRACE_DECAYS = 64;
