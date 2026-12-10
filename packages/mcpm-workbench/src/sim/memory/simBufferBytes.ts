import type { GridElement } from '../../../@types/grid/GridElement';
import type { SimBufferBytes } from '../../../@types/sim/memory/SimBufferBytes';
import type { SimLaneCounts } from '../../../@types/sim/SimLaneCounts';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { BYTES_PER_ELEMENT } from '../bytesPerElement.constant';
import { BYTES_PER_AGENT_LANE_ENTRY } from './bytesPerAgentLaneEntry.constant';
import { bufferBytesForDims } from './bufferBytesForDims';
import { agentSortBricksPerAxis } from '../sort/agentSortBricksPerAxis';

/**
 * simBufferBytes — the one table of sim buffer sizes: createGridBuffers allocates from it,
 * planGridBudget refuses against it and estimateGridBudgetBytes sums it, so none can
 * disagree. Key order is allocation order, so a refusal names the first buffer that fails.
 */
export function simBufferBytes(
  dims: Vec3,
  lanes: SimLaneCounts,
  element: GridElement,
): SimBufferBytes {
  const grid = bufferBytesForDims(dims, BYTES_PER_ELEMENT[element]);
  const lane = (lanes.pointCount + lanes.agentCount) * BYTES_PER_AGENT_LANE_ENTRY;
  return {
    depositA: grid,
    depositB: grid,
    trace: grid,
    agentX: lane,
    agentY: lane,
    agentZ: lane,
    agentPhi: lane,
    agentTheta: lane,
    agentWeight: lane,
    densities: lanes.pointCount * BYTES_PER_AGENT_LANE_ENTRY, // histogram.wesl writes idx < nDataPoints only
    // The agent sort's (createAgentSort): a u32 per row, an f32 per row, a u32 per brick.
    sortDest: lane,
    laneScratch: lane,
    bucketCounts: agentSortBricksPerAxis(dims).reduce((product, n) => product * n, 1) * 4,
  };
}
