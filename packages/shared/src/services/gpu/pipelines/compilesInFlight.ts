const inFlight = new WeakMap<GPUDevice, number>();

/** Pipeline compiles started on `device` that have not settled; the engine holds the scene unsettled and the loop awake while it is above zero. */
export function compilesInFlight(device: GPUDevice): number {
  return inFlight.get(device) ?? 0;
}

/** Counts `compile` until it settles, fulfilled or rejected; the rejection still reaches the caller. */
export function countCompile<T>(device: GPUDevice, compile: Promise<T>): Promise<T> {
  inFlight.set(device, compilesInFlight(device) + 1);
  return compile.finally(() => inFlight.set(device, compilesInFlight(device) - 1));
}
