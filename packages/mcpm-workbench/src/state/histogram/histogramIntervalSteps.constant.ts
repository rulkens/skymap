// The histogram pass runs only with its readback (McpmHarness.readHistogram), which is
// worth throttling: mapAsync is a host round trip, and every sim step already queues
// one GPU submission of its own.
// Steps, not wall-clock, so the convergence plot's x-axis is exact step counts.
export const HISTOGRAM_INTERVAL_STEPS = 20;
