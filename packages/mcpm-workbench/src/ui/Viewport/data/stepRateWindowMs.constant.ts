// The span the sim-speed readout averages over. A whole number of seconds holds a whole number of
// redraw periods at every integer draws/sec (2 at the slider's floor of 1), so each reading holds
// the same share of redraw stalls whatever its phase; 2 s still follows a change quickly.
export const STEP_RATE_WINDOW_MS = 2000;
