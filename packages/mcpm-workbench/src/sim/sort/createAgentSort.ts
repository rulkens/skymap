/**
 * createAgentSort — the host side of the agent counting sort (mcpm/agentSort/): count rows
 * per brick, scan the counts, turn ranks into destination rows, then scatter each lane
 * through `laneScratch` and copy the range back. Bind-group layouts are explicit, as in
 * createMcpmHarness; the uniform is written once, since box and row range are fixed.
 */
import type { AgentSort } from '../../../@types/sim/AgentSort';
import type { GridBox } from '../../../@types/grid/GridBox';
import type { GridBuffers } from '../../../@types/sim/GridBuffers';
import { createShaderModuleWithDevLog } from '../../../../shared/src/services/gpu/shaderCompileLogger';
import countSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/count.wesl?static';
import scanSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scan.wesl?static';
import destSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/dest.wesl?static';
import scatterSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scatter.wesl?static';
import { AGENT_LANES } from '../agentLanes.constant';
import { agentSortBricksPerAxis } from './agentSortBricksPerAxis';
import { packAgentSortUniforms } from './packAgentSortUniforms';

// agentSort/io.wesl's @group(1) slots per pass. Exported for dispatchSlots.parity.test.ts.
export const AGENT_SORT_SLOTS = {
  count: [0, 1, 2, 3, 4],
  scan: [3, 5],
  dest: [0, 1, 2, 3, 4],
  scatter: [4, 6, 7],
} as const;
// key.wesl's SORT_GROUP_SIZE: invocations per row workgroup and entries per scan block.
export const AGENT_SORT_GROUP_SIZE = 256;

export function createAgentSort(opts: {
  readonly device: GPUDevice;
  readonly buffers: GridBuffers;
  readonly box: GridBox;
  readonly nDataPoints: number;
  readonly runCount: number;
}): AgentSort {
  const { device, buffers, nDataPoints, runCount } = opts;
  const bricksPerAxis = agentSortBricksPerAxis(opts.box.dims);
  const bucketCount = bricksPerAxis[0] * bricksPerAxis[1] * bricksPerAxis[2];

  // Scan levels: level 0 is the bucket table, each later one the previous level's block
  // totals, packed one after another in blockSums. The top level is a single block.
  const levels = [{ dataOffset: 0, count: bucketCount, sumsOffset: 0 }];
  for (let below = levels[0]!; below.count > AGENT_SORT_GROUP_SIZE; below = levels.at(-1)!) {
    const blocks = Math.ceil(below.count / AGENT_SORT_GROUP_SIZE);
    levels.push({
      dataOffset: below.sumsOffset,
      count: blocks,
      sumsOffset: below.sumsOffset + blocks,
    });
  }
  const blockSumsLength = levels.at(-1)!.sumsOffset + 1;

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

  const uniformLayout = device.createBindGroupLayout({
    label: 'mcpm-agent-sort-uniform-layout',
    entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }],
  });
  const storageLayout = (label: string, slots: readonly number[]): GPUBindGroupLayout =>
    device.createBindGroupLayout({
      label,
      entries: slots.map((binding) => ({
        binding,
        visibility: GPUShaderStage.COMPUTE,
        buffer: { type: 'storage' as const },
      })),
    });
  const rowsLayout = storageLayout('mcpm-agent-sort-rows-layout', AGENT_SORT_SLOTS.count);
  const scanLayout = storageLayout('mcpm-agent-sort-scan-layout', AGENT_SORT_SLOTS.scan);
  const scatterLayout = storageLayout('mcpm-agent-sort-scatter-layout', AGENT_SORT_SLOTS.scatter);

  const pipelineWith = (
    label: string,
    layout: GPUBindGroupLayout,
    module: GPUShaderModule,
    entryPoint: string,
    constants: Record<string, number> = {},
  ): GPUComputePipeline =>
    device.createComputePipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: [uniformLayout, layout] }),
      compute: { module, entryPoint, constants },
    });
  const moduleOf = (source: string, label: string): GPUShaderModule =>
    createShaderModuleWithDevLog(device, source, label);

  const countPipeline = pipelineWith(
    'mcpm-agent-sort-count',
    rowsLayout,
    moduleOf(countSource, 'mcpm-agent-sort-count'),
    'cs',
  );
  const destPipeline = pipelineWith(
    'mcpm-agent-sort-dest',
    rowsLayout,
    moduleOf(destSource, 'mcpm-agent-sort-dest'),
    'cs',
  );
  const scatterPipeline = pipelineWith(
    'mcpm-agent-sort-scatter',
    scatterLayout,
    moduleOf(scatterSource, 'mcpm-agent-sort-scatter'),
    'cs',
  );
  const scanModule = moduleOf(scanSource, 'mcpm-agent-sort-scan');
  const scanPipelines = levels.map((level, i) => {
    const constants = {
      SCAN_BUCKETS: i === 0 ? 1 : 0,
      SCAN_DATA_OFFSET: level.dataOffset,
      SCAN_COUNT: level.count,
      SCAN_SUMS_OFFSET: level.sumsOffset,
    };
    return {
      blocks: Math.ceil(level.count / AGENT_SORT_GROUP_SIZE),
      scan: pipelineWith(
        `mcpm-agent-sort-scan-${i}`,
        scanLayout,
        scanModule,
        'scanBlock',
        constants,
      ),
      add: pipelineWith(
        `mcpm-agent-sort-scan-add-${i}`,
        scanLayout,
        scanModule,
        'addBlockSums',
        constants,
      ),
    };
  });

  const uniformBindGroup = device.createBindGroup({
    label: 'mcpm-agent-sort-uniforms',
    layout: uniformLayout,
    entries: [{ binding: 0, resource: { buffer: uniform } }],
  });
  const rowsBindGroup = device.createBindGroup({
    label: 'mcpm-agent-sort-rows',
    layout: rowsLayout,
    entries: [
      { binding: 0, resource: { buffer: buffers.agentX } },
      { binding: 1, resource: { buffer: buffers.agentY } },
      { binding: 2, resource: { buffer: buffers.agentZ } },
      { binding: 3, resource: { buffer: buffers.bucketCounts } },
      { binding: 4, resource: { buffer: buffers.sortDest } },
    ],
  });
  const scanBindGroup = device.createBindGroup({
    label: 'mcpm-agent-sort-scan',
    layout: scanLayout,
    entries: [
      { binding: 3, resource: { buffer: buffers.bucketCounts } },
      { binding: 5, resource: { buffer: blockSums } },
    ],
  });
  const scatterBindGroups = AGENT_LANES.map((lane) => ({
    lane: buffers[lane.buffer],
    bindGroup: device.createBindGroup({
      label: `mcpm-agent-sort-scatter-${lane.seeded}`,
      layout: scatterLayout,
      entries: [
        { binding: 4, resource: { buffer: buffers.sortDest } },
        { binding: 6, resource: { buffer: buffers[lane.buffer] } },
        { binding: 7, resource: { buffer: buffers.laneScratch } },
      ],
    }),
  }));

  // One invocation per sorted row, spilling into y past the per-dimension group limit.
  const rowGroups = Math.ceil((runCount - nDataPoints) / AGENT_SORT_GROUP_SIZE);
  const groupsX = Math.min(rowGroups, device.limits.maxComputeWorkgroupsPerDimension);
  const groupsY = Math.ceil(rowGroups / groupsX);
  const rangeOffset = nDataPoints * 4;
  const rangeBytes = (runCount - nDataPoints) * 4;

  const encodeScatter = (encoder: GPUCommandEncoder, bindGroup: GPUBindGroup): void => {
    const pass = encoder.beginComputePass({ label: 'mcpm-agent-sort-scatter' });
    pass.setBindGroup(0, uniformBindGroup);
    pass.setPipeline(scatterPipeline);
    pass.setBindGroup(1, bindGroup);
    pass.dispatchWorkgroups(groupsX, groupsY);
    pass.end();
  };

  return {
    encode(encoder: GPUCommandEncoder): void {
      encoder.clearBuffer(buffers.bucketCounts);
      const pass = encoder.beginComputePass({ label: 'mcpm-agent-sort' });
      pass.setBindGroup(0, uniformBindGroup);
      pass.setPipeline(countPipeline);
      pass.setBindGroup(1, rowsBindGroup);
      pass.dispatchWorkgroups(groupsX, groupsY);
      pass.setBindGroup(1, scanBindGroup);
      for (const level of scanPipelines) {
        pass.setPipeline(level.scan);
        pass.dispatchWorkgroups(level.blocks);
      }
      // Top down: each level adds the totals the level above has just finished scanning.
      for (const level of scanPipelines.slice(0, -1).reverse()) {
        pass.setPipeline(level.add);
        pass.dispatchWorkgroups(level.blocks);
      }
      pass.setPipeline(destPipeline);
      pass.setBindGroup(1, rowsBindGroup);
      pass.dispatchWorkgroups(groupsX, groupsY);
      pass.end();
      // Copies sit between passes, so each lane's scatter reads the scratch lane only after
      // the previous lane's copy has drained it.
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
