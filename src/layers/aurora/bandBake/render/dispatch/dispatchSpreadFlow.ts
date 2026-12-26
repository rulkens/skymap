import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { BandBakeRun } from '../../@types/BandBakeRun';
import { BAND_FINE_SIZE } from '../../data/bandBake.constants';
import { runOverCells } from '../../utils/runOverCells';
import { SPREAD_FLOW_LAYOUT } from '../layouts/flow/spreadFlowLayout';

/** The band's flow on the fine grid, which the fine fluid rides on. */
export const dispatchSpreadFlow: DispatchFn<BandBakeDef, [run: BandBakeRun]> = (
  pass,
  { device, pipelines },
  { band, work },
) => {
  runOverCells(
    pass,
    pipelines.spreadFlow,
    bindGroup(device, SPREAD_FLOW_LAYOUT, {
      flow: band.flow,
      velocityIn: band.velocity[0],
      velocityOut: work.background,
    }),
    BAND_FINE_SIZE,
  );
};
