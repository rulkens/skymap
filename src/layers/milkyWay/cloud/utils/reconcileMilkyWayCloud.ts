import type { MilkyWayCloudDef } from '../@types/MilkyWayCloudDef';
import type { MilkyWayCloudGeneration } from '../@types/MilkyWayCloudGeneration';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import { generateMilkyWayCloud } from '../render/jobs/generateMilkyWayCloud';

/**
 * Generate iff the buffers on screen were made at a different count (or none yet). The compare
 * lives with the record because that is where the fact is: a slider drag and a tier re-seed
 * answer identically. At most one job runs; a count that moves meanwhile is caught by the next
 * frame's call after it lands. A drag-driven slider pays a full allocate + dispatch per tick,
 * accepted for a dev knob.
 */
export function reconcileMilkyWayCloud(
  cloud: Renderer<MilkyWayCloudDef>,
  generation: MilkyWayCloudGeneration,
  wantedCount: number,
): void {
  if (generation.inFlight) return;
  if (generation.buffers !== null && generation.starCount === wantedCount) return;
  generation.inFlight = true;
  generateMilkyWayCloud(cloud, wantedCount).then(
    (buffers) => {
      const old = generation.buffers;
      old?.starBuf.destroy();
      old?.dustBuf?.destroy();
      if (generation.released) {
        buffers.starBuf.destroy();
        buffers.dustBuf?.destroy();
        return;
      }
      generation.buffers = buffers;
      generation.starCount = wantedCount;
      generation.inFlight = false;
    },
    // A failed compile was logged once by `compilePipeline`; staying in flight keeps the old
    // behaviour (loading, no retry loop) rather than recompiling every frame.
    () => {},
  );
}
