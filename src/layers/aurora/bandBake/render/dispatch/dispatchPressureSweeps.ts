import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { PressureLevel } from '../../@types/PressureLevel';
import { runOverCells } from '../../utils/runOverCells';
import { SMOOTH_PRESSURE_LAYOUT } from '../layouts/pressure/smoothPressureLayout';

/** `count` Jacobi passes on one level, from the buffer `held`. */
export const dispatchPressureSweeps: DispatchFn<
  BandBakeDef,
  [level: PressureLevel, held: 0 | 1, count: number]
> = (pass, { device, pipelines }, level, held, count) => {
  for (let done = 0; done < count; done += 1) {
    const from = (held + done) % 2;
    runOverCells(
      pass,
      pipelines.smoothPressure,
      bindGroup(device, SMOOTH_PRESSURE_LAYOUT, {
        level: level.uniform,
        source: level.cells[from]!,
        result: level.cells[1 - from]!,
      }),
      level.size,
    );
  }
};
