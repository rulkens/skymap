import type { MilkyWayCloudGeneration } from '../@types/MilkyWayCloudGeneration';

/** Free the current generation's buffers; a job still running frees its own when it lands. */
export function releaseMilkyWayCloud(generation: MilkyWayCloudGeneration): void {
  generation.released = true;
  generation.buffers?.starBuf.destroy();
  generation.buffers?.dustBuf?.destroy();
  generation.buffers = null;
}
