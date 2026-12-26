const tails = new WeakMap<GPUBuffer, Promise<unknown>>();

/**
 * Copies into `staging`, maps it, decodes while mapped and unmaps. Requests on the same buffer
 * run one at a time (a second `mapAsync` on a mapped buffer throws), and the copy sits inside
 * the queue with its map so a later request never submits into a buffer an earlier one holds.
 * A request whose `signal` aborted before its turn skips the GPU work, which is how a slider
 * drag collapses to its last copy. Returns null when aborted.
 */
export function readbackThroughStaging<T>(
  device: GPUDevice,
  staging: GPUBuffer,
  encodeCopy: (encoder: GPUCommandEncoder) => void,
  decode: (mapped: ArrayBuffer) => T,
  signal?: AbortSignal,
): Promise<T | null> {
  const run = async (): Promise<T | null> => {
    if (signal?.aborted) return null;
    const encoder = device.createCommandEncoder({ label: `readback:${staging.label}` });
    encodeCopy(encoder);
    device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    // A throw between map and unmap would strand the buffer mapped for good.
    let value: T;
    try {
      value = decode(staging.getMappedRange());
    } finally {
      staging.unmap();
    }
    return signal?.aborted ? null : value;
  };
  const result = (tails.get(staging) ?? Promise.resolve()).then(run, run);
  tails.set(
    staging,
    result.catch(() => undefined),
  );
  return result;
}
