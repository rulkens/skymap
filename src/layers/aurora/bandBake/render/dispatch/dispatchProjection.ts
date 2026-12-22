import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandGrid } from '../../@types/BandGrid';
import { pressureCycleHeld } from '../../utils/pressureCycleHeld';
import { runOverCells } from '../../utils/runOverCells';
import { DIVERGENCE_OF_LAYOUT } from '../layouts/flow/divergenceOfLayout';
import { PROJECT_FLOW_LAYOUT } from '../layouts/flow/projectFlowLayout';
import { dispatchPressureCycle } from './dispatchPressureCycle';

/** Takes `source` to its divergence-free part, in the grid's `velocity[0]`. */
export const dispatchProjection: DispatchFn<
  BandBakeDef,
  [grid: BandGrid, source: GPUBuffer, cycles: number]
> = (pass, baker, grid, source, cycles) => {
  const { device, pipelines } = baker;
  const { size, flow, levels, velocity } = grid;
  const finest = levels[0]!;
  runOverCells(
    pass,
    pipelines.divergenceOf,
    bindGroup(device, DIVERGENCE_OF_LAYOUT, {
      flow,
      velocityIn: source,
      pressureOut: finest.cells[0],
    }),
    size,
  );
  let held: 0 | 1 = 0;
  for (let done = 0; done < cycles; done += 1) {
    dispatchPressureCycle(pass, baker, levels, 0, held);
    held = pressureCycleHeld(0, levels.length, held);
  }
  runOverCells(
    pass,
    pipelines.projectFlow,
    bindGroup(device, PROJECT_FLOW_LAYOUT, {
      flow,
      velocityIn: source,
      pressureIn: finest.cells[held]!,
      velocityOut: velocity[0],
    }),
    size,
  );
};
