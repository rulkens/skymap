import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { ready } from '../../../../../../services/gpu/ready';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import {
  ISM_MAP_FLUID_CHUNK_BUDGET_MS,
  ISM_MAP_FLUID_CHUNKS_IN_FLIGHT,
} from '../../data/ismMapFluidChunkBudgetMs.constants';
import { uploadIsmMapFluidSetup } from '../../utils/uploadIsmMapFluidSetup';
import { writeIsmMapGrid } from '../../utils/writeIsmMapGrid';
import type { IsmMapFluidRequest } from '../@types/IsmMapFluidRequest';
import { dispatchIsmMapFluid } from '../dispatch/dispatchIsmMapFluid';
import { dispatchIsmMapFluidPack } from '../dispatch/dispatchIsmMapFluidPack';
import { dispatchIsmMapOutput } from '../dispatch/dispatchIsmMapOutput';

/**
 * The fluid rebuild spread over frames: the setup once, then chunks of steps sized to the GPU
 * budget from the average ms per step so far, two in flight so the queue never drains between them.
 * The average runs from the job's start, not from the last gap: Android resolves
 * `onSubmittedWorkDone` by polling, so two completions can land in one tick and a last-gap
 * estimate reads ~0 ms and sizes the next chunk to every remaining step (a ~1 s GPU stall).
 * The state textures ping-pong and leave `map` untouched until the last chunk's pack, so a
 * rebuild shows the previous map throughout. An aborted run lands nothing further.
 */
export const runIsmMapFluid: JobFn<
  IsmMapDef,
  [request: IsmMapFluidRequest, signal: AbortSignal],
  null
> = async (renderer, { setup }, signal) => {
  if (setup === null) return null;
  const ism = ready(renderer.device, renderer);
  if (ism === null) throw new Error('ISM map pipelines are not compiled');
  const { device } = ism;
  const { steps } = setup.fluid;
  uploadIsmMapFluidSetup(ism, setup);

  const aborted = () => Object.assign(new Error('aborted'), { name: 'AbortError' });
  const outstanding: { done: Promise<void>; from: number; count: number }[] = [];
  let msPerStep: number | null = null;
  const startedAt = performance.now();
  let stepsLanded = 0;
  let next = 0;
  while (next < steps || outstanding.length > 0) {
    while (next < steps && outstanding.length < ISM_MAP_FLUID_CHUNKS_IN_FLIGHT) {
      if (signal.aborted) throw aborted();
      const from = next;
      const count: number =
        msPerStep === null
          ? 1
          : Math.min(
              Math.max(Math.round(ISM_MAP_FLUID_CHUNK_BUDGET_MS / msPerStep), 1),
              steps - from,
            );
      const to = from + count;
      const encoder = device.createCommandEncoder({ label: 'galaxy:ismMapFluidChunk' });
      const pass = encoder.beginComputePass({ label: 'galaxy:ismMapFluidChunk' });
      dispatchIsmMapFluid(pass, ism, { from, to, events: setup.events });
      if (to === steps) {
        // The output bake reads the grid uniform; written only now so the previous map keeps its grid until this one lands.
        writeIsmMapGrid(ism, setup.grid);
        dispatchIsmMapFluidPack(pass, ism, steps);
        dispatchIsmMapOutput(pass, ism);
      }
      pass.end();
      device.queue.submit([encoder.finish()]);
      outstanding.push({ done: device.queue.onSubmittedWorkDone(), from, count });
      next = to;
    }
    const chunk = outstanding.shift()!;
    await chunk.done;
    if (signal.aborted) throw aborted();
    // Average since the start, not the last gap: a batched resolution only shifts time between
    // chunks. GPU idle between chunks inflates it, which only makes chunks smaller.
    stepsLanded += chunk.count;
    msPerStep = (performance.now() - startedAt) / stepsLanded;
  }
  return null;
};
