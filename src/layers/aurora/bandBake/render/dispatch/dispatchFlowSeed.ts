import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { SEED_CYCLES } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { SEED_FLOW_LAYOUT } from '../layouts/flow/seedFlowLayout';
import { dispatchProjection } from './dispatchProjection';
import { dispatchSpreadFlow } from './dispatchSpreadFlow';

/** The band's flow before it runs: the shear and the vortices, made divergence-free. */
export const dispatchFlowSeed: DispatchFn<BandBakeDef, [run: BandBakeRun]> = (pass, baker, run) => {
  const { device, pipelines } = baker;
  const { flow, velocity, size } = run.band;
  runOverCells(
    pass,
    pipelines.seedFlow,
    bindGroup(device, SEED_FLOW_LAYOUT, {
      flow,
      velocityOut: velocity[1],
    }),
    size,
  );
  dispatchProjection(pass, baker, run.band, velocity[1], SEED_CYCLES);
  dispatchSpreadFlow(pass, baker, run);
};
