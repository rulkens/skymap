import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { STEP_CYCLES } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { ADVECT_FLOW_LAYOUT } from '../layouts/flow/advectFlowLayout';
import { dispatchProjection } from './dispatchProjection';
import { dispatchSpreadFlow } from './dispatchSpreadFlow';

/** One step of the band's flow. */
export const dispatchBandStep: DispatchFn<BandBakeDef, [run: BandBakeRun]> = (pass, baker, run) => {
  const { device, pipelines } = baker;
  const { flow, velocity, size } = run.band;
  runOverCells(
    pass,
    pipelines.advectFlow,
    bindGroup(device, ADVECT_FLOW_LAYOUT, {
      flow,
      velocityIn: velocity[0],
      velocityOut: velocity[1],
    }),
    size,
  );
  dispatchProjection(pass, baker, run.band, velocity[1], STEP_CYCLES);
  dispatchSpreadFlow(pass, baker, run);
};
