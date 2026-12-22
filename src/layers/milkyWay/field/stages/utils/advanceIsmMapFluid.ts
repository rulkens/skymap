import { ISM_MAP_FLUID_CHUNK_BUDGET_MS } from '../../ismMap/data/ismMapFluidChunkBudgetMs.constants';
import type { GalaxyIsmMapGridRadius } from '../../ismMap/@types/GalaxyIsmMapGridRadius';
import { dispatchIsmMapFluid } from '../../ismMap/render/dispatch/dispatchIsmMapFluid';
import { dispatchIsmMapFluidPack } from '../../ismMap/render/dispatch/dispatchIsmMapFluidPack';
import { dispatchIsmMapOutput } from '../../ismMap/render/dispatch/dispatchIsmMapOutput';
import { uploadIsmMapFluidSetup } from '../../ismMap/utils/uploadIsmMapFluidSetup';
import type { FieldStageContext } from '../@types/FieldStageContext';
import { sameFieldKey } from './sameFieldKey';

/**
 * One frame's share of the fluid rebuild: submits the next chunk of steps in an encoder of its
 * own (the runner's is submitted after it, so the row's ring means follow the final chunk) and
 * returns 'pending' until the last one is in. The state textures ping-pong and leave `map`
 * untouched until the final pack, so a rebuild shows the previous map throughout. A chunk is
 * sized to the GPU budget from the last measured ms per step; the seed step is cheaper than the
 * rest, so only chunks past it are timed. One chunk in flight at most: a frame whose chunk has not
 * resolved submits nothing.
 */
export function advanceIsmMapFluid(
  ctx: FieldStageContext,
  key: readonly unknown[],
  grid: GalaxyIsmMapGridRadius,
): 'pending' | 'done' {
  const { device, ism, model, input, fluid: run } = ctx;
  const params = input.fieldTuning.ismMapFluid;
  if (run.key === null || !sameFieldKey(run.key, key)) {
    run.key = key;
    run.next = 0;
  }
  if (run.inFlight) return 'pending';

  const from = run.next;
  const count =
    run.msPerStep === null
      ? 1
      : Math.min(
          Math.max(Math.round(ISM_MAP_FLUID_CHUNK_BUDGET_MS / run.msPerStep), 1),
          params.steps - from,
        );
  const to = from + count;
  if (from === 0) {
    uploadIsmMapFluidSetup(ism, {
      fluid: params,
      grid,
      armForcing: model.armForcing,
      events: model.fluidEvents,
    });
  }

  const encoder = device.createCommandEncoder({ label: 'galaxy:ismMapFluidChunk' });
  const pass = encoder.beginComputePass({ label: 'galaxy:ismMapFluidChunk' });
  dispatchIsmMapFluid(pass, ism, { from, to, events: model.fluidEvents });
  const last = to === params.steps;
  if (last) {
    dispatchIsmMapFluidPack(pass, ism, params.steps);
    dispatchIsmMapOutput(pass, ism);
  }
  pass.end();
  device.queue.submit([encoder.finish()]);

  if (last) {
    run.key = null;
    run.next = 0;
    return 'done';
  }
  run.next = to;
  run.inFlight = true;
  const submitted = performance.now();
  void device.queue.onSubmittedWorkDone().then(() => {
    run.inFlight = false;
    if (from > 0) run.msPerStep = (performance.now() - submitted) / count;
    run.requestRender();
  });
  return 'pending';
}
