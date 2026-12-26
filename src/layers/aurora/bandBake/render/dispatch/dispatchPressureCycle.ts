import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { PressureLevel } from '../../@types/PressureLevel';
import { COARSEST_SWEEPS, POST_SWEEPS, PRE_SWEEPS } from '../../data/bandBake.constants';
import { pressureCycleHeld } from '../../utils/pressureCycleHeld';
import { runOverCells } from '../../utils/runOverCells';
import { RESTRICT_RESIDUAL_LAYOUT } from '../layouts/pressure/restrictResidualLayout';
import { PROLONG_CORRECTION_LAYOUT } from '../layouts/pressure/prolongCorrectionLayout';
import { dispatchPressureSweeps } from './dispatchPressureSweeps';

/** One multigrid V-cycle from `depth` down; `pressureCycleHeld` says where the level ends up. */
export const dispatchPressureCycle: DispatchFn<
  BandBakeDef,
  [levels: readonly PressureLevel[], depth: number, held: 0 | 1]
> = (pass, baker, levels, depth, held) => {
  const { device, pipelines } = baker;
  const level = levels[depth]!;
  const coarser = levels[depth + 1];
  if (coarser === undefined) {
    dispatchPressureSweeps(pass, baker, level, held, COARSEST_SWEEPS);
    return;
  }
  dispatchPressureSweeps(pass, baker, level, held, PRE_SWEEPS);
  const smoothed = (held + PRE_SWEEPS) % 2;
  runOverCells(
    pass,
    pipelines.restrictResidual,
    bindGroup(device, RESTRICT_RESIDUAL_LAYOUT, {
      level: coarser.uniform,
      other: level.cells[smoothed]!,
      result: coarser.cells[0],
    }),
    coarser.size,
  );
  // The restriction writes the coarser level's first buffer.
  dispatchPressureCycle(pass, baker, levels, depth + 1, 0);
  const solved = pressureCycleHeld(depth + 1, levels.length, 0);
  runOverCells(
    pass,
    pipelines.prolongCorrection,
    bindGroup(device, PROLONG_CORRECTION_LAYOUT, {
      level: level.uniform,
      source: level.cells[smoothed]!,
      other: coarser.cells[solved]!,
      result: level.cells[1 - smoothed]!,
    }),
    level.size,
  );
  dispatchPressureSweeps(pass, baker, level, (1 - smoothed) as 0 | 1, POST_SWEEPS);
};
