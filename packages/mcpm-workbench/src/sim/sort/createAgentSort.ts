/**
 * createAgentSort — the host side of the agent counting sort (mcpm/agentSort/): count rows
 * per brick, scan the counts, turn ranks into destination rows, then scatter each lane
 * through `laneScratch` and copy the range back. Bind-group layouts are explicit, as in
 * createMcpmHarness; the uniform is written once, since box and row range are fixed.
 */
import type { AgentSort } from '../../../@types/sim/AgentSort';
import type { GridBox } from '../../../@types/grid/GridBox';
import type { GridBuffers } from '../../../@types/sim/GridBuffers';
import { bindGroup } from '../../../../shared/src/services/gpu/pipelines/bindGroup';
import { computePipeline } from '../../../../shared/src/services/gpu/pipelines/computePipeline';
import { AGENT_LANES } from '../agentLanes.constant';
import {
  AGENT_SORT_COUNT_LAYOUT,
  AGENT_SORT_DEST_LAYOUT,
  AGENT_SORT_SCAN_LAYOUT,
  AGENT_SORT_SCATTER_LAYOUT,
  AGENT_SORT_UNIFORM_LAYOUT,
  agentSortPipelineSpecs,
} from './agentSortPipelines';
import { AGENT_SORT_GROUP_SIZE } from './agentSortGroupSize.constant';
import { agentSortBricksPerAxis } from './agentSortBricksPerAxis';
import { agentSortScanLevels } from './agentSortScanLevels';
import { packAgentSortUniforms } from './packAgentSortUniforms';

export async function createAgentSort(opts: {
  readonly device: GPUDevice;
  readonly buffers: GridBuffers;
  readonly box: GridBox;
  readonly nDataPoints: number;
  readonly runCount: number;
}): Promise<AgentSort> {
  const { device, buffers, nDataPoints, runCount } = opts;
  const bricksPerAxis = agentSortBricksPerAxis(opts.box.dims);
  const { levels, blockSumsLength } = agentSortScanLevels(
    bricksPerAxis[0] * bricksPerAxis[1] * bricksPerAxis[2],
  );

  const uniforms = packAgentSortUniforms(bricksPerAxis, nDataPoints, runCount);
  const uniform = device.createBuffer({
    label: 'mcpm-agent-sort-uniforms',
    size: uniforms.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(uniform, 0, uniforms);
  const blockSums = device.createBuffer({
    label: 'mcpm-agent-sort-block-sums',
    size: blockSumsLength * 4,
    usage: GPUBufferUsage.STORAGE,
  });

  const specs = agentSortPipelineSpecs(levels);
  const [countPipeline, destPipeline, scatterPipeline, ...scanPipelineList] = await Promise.all([
    computePipeline(device, specs.count),
    computePipeline(device, specs.dest),
    computePipeline(device, specs.scatter),
    ...specs.scan.flatMap((level) => [
      computePipeline(device, level.scan),
      computePipeline(device, level.add),
    ]),
  ]);

  // Every sort dispatch spills into y past the per-dimension group limit, so neither the
  // row count nor the bucket count has a ceiling short of that limit squared.
  const maxGroups = device.limits.maxComputeWorkgroupsPerDimension;
  const spilled = (groups: number): readonly [number, number] => {
    const groupsX = Math.min(groups, maxGroups);
    return [groupsX, Math.ceil(groups / groupsX)];
  };

  const scanPipelines = levels.map((level, i) => ({
    groups: spilled(Math.ceil(level.count / AGENT_SORT_GROUP_SIZE)),
    scan: scanPipelineList[2 * i]!,
    add: scanPipelineList[2 * i + 1]!,
  }));

  const uniformBindGroup = bindGroup(device, AGENT_SORT_UNIFORM_LAYOUT, { sortInfo: uniform });
  const rows = {
    posX: buffers.agentX,
    posY: buffers.agentY,
    posZ: buffers.agentZ,
    sortDest: buffers.sortDest,
  };
  // One buffer: the scan turns the counts into offsets in place.
  const countBindGroup = bindGroup(device, AGENT_SORT_COUNT_LAYOUT, {
    ...rows,
    bucketCounts: buffers.bucketCounts,
  });
  const destBindGroup = bindGroup(device, AGENT_SORT_DEST_LAYOUT, {
    ...rows,
    bucketOffsets: buffers.bucketCounts,
  });
  const scanBindGroup = bindGroup(device, AGENT_SORT_SCAN_LAYOUT, {
    bucketOffsets: buffers.bucketCounts,
    blockSums,
  });
  const scatterBindGroups = AGENT_LANES.map((lane) => ({
    lane: buffers[lane.buffer],
    bindGroup: bindGroup(device, AGENT_SORT_SCATTER_LAYOUT, {
      sortDest: buffers.sortDest,
      lane: buffers[lane.buffer],
      laneScratch: buffers.laneScratch,
    }),
  }));

  // One invocation per sorted row.
  const rowGroups = spilled(Math.ceil((runCount - nDataPoints) / AGENT_SORT_GROUP_SIZE));
  const rangeOffset = nDataPoints * 4;
  const rangeBytes = (runCount - nDataPoints) * 4;

  const encodeScatter = (encoder: GPUCommandEncoder, bindGroup: GPUBindGroup): void => {
    const pass = encoder.beginComputePass({ label: 'mcpm-agent-sort-scatter' });
    pass.setBindGroup(0, uniformBindGroup);
    pass.setPipeline(scatterPipeline);
    pass.setBindGroup(1, bindGroup);
    pass.dispatchWorkgroups(...rowGroups);
    pass.end();
  };

  return {
    encode(encoder: GPUCommandEncoder): void {
      encoder.clearBuffer(buffers.bucketCounts);
      const pass = encoder.beginComputePass({ label: 'mcpm-agent-sort' });
      pass.setBindGroup(0, uniformBindGroup);
      pass.setPipeline(countPipeline);
      pass.setBindGroup(1, countBindGroup);
      pass.dispatchWorkgroups(...rowGroups);
      pass.setBindGroup(1, scanBindGroup);
      for (const level of scanPipelines) {
        pass.setPipeline(level.scan);
        pass.dispatchWorkgroups(...level.groups);
      }
      // Top down: each level adds the totals the level above has just finished scanning.
      for (const level of scanPipelines.slice(0, -1).reverse()) {
        pass.setPipeline(level.add);
        pass.dispatchWorkgroups(...level.groups);
      }
      pass.setPipeline(destPipeline);
      pass.setBindGroup(1, destBindGroup);
      pass.dispatchWorkgroups(...rowGroups);
      pass.end();
      // Copies sit between passes, so a lane's scatter overwrites the scratch lane only
      // after the previous lane's copy has read it out.
      for (const { lane, bindGroup } of scatterBindGroups) {
        encodeScatter(encoder, bindGroup);
        encoder.copyBufferToBuffer(buffers.laneScratch, rangeOffset, lane, rangeOffset, rangeBytes);
      }
    },
    destroy(): void {
      uniform.destroy();
      blockSums.destroy();
    },
  };
}
