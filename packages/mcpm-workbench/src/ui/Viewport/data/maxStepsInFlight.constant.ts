// Sim steps submitted but not yet finished on the GPU before the frame loop waits: two keeps
// the GPU busy across the gap between a completion and the next rAF tick.
export const MAX_STEPS_IN_FLIGHT = 2;
