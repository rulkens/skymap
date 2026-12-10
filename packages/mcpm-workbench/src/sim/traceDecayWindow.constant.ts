// Frozen steps per trace decay (traceDecay.wesl, createMcpmHarness). Anchor box, 2026-12-10:
// 80 / 90 / 95 steps/s at 4 / 8 / 16 against 48 decaying every step; reads (2 draws/s, a
// histogram every 20 steps) flush most windows early, so longer ones buy little. Pre-scaled
// adds grow by up to (1/0.985)^15 = 1.25 there; the trace peaks near 4e3, far under f16's 65504.
export const TRACE_DECAY_WINDOW = 16;
