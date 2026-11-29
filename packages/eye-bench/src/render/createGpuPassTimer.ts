import type { GpuPassTimer } from '../../@types/render/GpuPassTimer';

const SAMPLES_KEPT = 60;
const TIMESTAMP_BYTES = 16;

const ERROR_SCOPES: readonly GPUErrorFilter[] = ['validation', 'out-of-memory', 'internal'];

/** Times one render pass with timestamp queries; null when the device has no `timestamp-query`
 * or cannot make the query set. Metal shares a small pool of counter buffers between every tab
 * of the browser, and a pass that names an invalid query set fails its whole frame.
 * One readback in flight at a time: frames that land while it is mapped go untimed. */
export async function createGpuPassTimer(device: GPUDevice): Promise<GpuPassTimer | null> {
  if (!device.features.has('timestamp-query')) return null;
  for (const filter of ERROR_SCOPES) device.pushErrorScope(filter);
  const querySet = device.createQuerySet({ label: 'eye-bench-timer', type: 'timestamp', count: 2 });
  const errors = await Promise.all(ERROR_SCOPES.map(() => device.popErrorScope()));
  if (errors.some((error) => error !== null)) return null;
  const resolveBuffer = device.createBuffer({
    label: 'eye-bench-timer-resolve',
    size: TIMESTAMP_BYTES,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  const readBuffer = device.createBuffer({
    label: 'eye-bench-timer-read',
    size: TIMESTAMP_BYTES,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
  });
  const samplesMs: number[] = [];
  let readState: 'idle' | 'copied' | 'mapping' = 'idle';

  return {
    timestampWrites: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
    resolve(encoder) {
      encoder.resolveQuerySet(querySet, 0, 2, resolveBuffer, 0);
      if (readState !== 'idle') return;
      encoder.copyBufferToBuffer(resolveBuffer, 0, readBuffer, 0, TIMESTAMP_BYTES);
      readState = 'copied';
    },
    collect() {
      if (readState !== 'copied') return;
      readState = 'mapping';
      void readBuffer.mapAsync(GPUMapMode.READ).then(() => {
        const [begin, end] = new BigUint64Array(readBuffer.getMappedRange());
        readBuffer.unmap();
        readState = 'idle';
        if (begin === undefined || end === undefined || end < begin) return;
        samplesMs.push(Number(end - begin) / 1e6);
        if (samplesMs.length > SAMPLES_KEPT) samplesMs.shift();
      });
    },
    lastMs() {
      return samplesMs.length === 0 ? null : samplesMs[samplesMs.length - 1]!;
    },
    averageMs() {
      return samplesMs.length === 0
        ? null
        : samplesMs.reduce((sum, ms) => sum + ms, 0) / samplesMs.length;
    },
  };
}
