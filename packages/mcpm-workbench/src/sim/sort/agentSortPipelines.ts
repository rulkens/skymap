/**
 * The agent counting sort as data (mcpm/agentSort/): explicit layouts per pass, and the
 * pipeline specs, whose scan constants vary with the brick count.
 */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { AgentSortScanLevels } from '../../../@types/sim/AgentSortScanLevels';
import { bindGroupLayoutSpec } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../shared/src/services/gpu/pipelines/bufferEntry';
import countSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/count.wesl?static';
import scanSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scan.wesl?static';
import destSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/dest.wesl?static';
import scatterSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scatter.wesl?static';

// agentSort/io.wesl's @group(1) slots per pass. Exported for dispatchSlots.parity.test.ts.
export const AGENT_SORT_SLOTS = {
  count: [0, 1, 2, 3, 4],
  scan: [3, 5],
  dest: [0, 1, 2, 3, 4],
  scatter: [4, 6, 7],
} as const;

const storageEntries = (slots: readonly number[]): GPUBindGroupLayoutEntry[] =>
  slots.map((binding) => bufferEntry(binding, GPUShaderStage.COMPUTE, 'storage'));

export const AGENT_SORT_UNIFORM_LAYOUT = bindGroupLayoutSpec('mcpm-agent-sort-uniform-layout', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
]);
// count and dest bind the same slots, so they share one layout.
export const AGENT_SORT_ROWS_LAYOUT = bindGroupLayoutSpec(
  'mcpm-agent-sort-rows-layout',
  storageEntries(AGENT_SORT_SLOTS.count),
);
export const AGENT_SORT_SCAN_LAYOUT = bindGroupLayoutSpec(
  'mcpm-agent-sort-scan-layout',
  storageEntries(AGENT_SORT_SLOTS.scan),
);
export const AGENT_SORT_SCATTER_LAYOUT = bindGroupLayoutSpec(
  'mcpm-agent-sort-scatter-layout',
  storageEntries(AGENT_SORT_SLOTS.scatter),
);

const ROWS = [AGENT_SORT_UNIFORM_LAYOUT, AGENT_SORT_ROWS_LAYOUT];
const SCAN = [AGENT_SORT_UNIFORM_LAYOUT, AGENT_SORT_SCAN_LAYOUT];

export function agentSortPipelineSpecs(levels: AgentSortScanLevels['levels']) {
  const scanSpec = (label: string, entryPoint: string, i: number): ComputePipelineSpec => {
    const level = levels[i]!;
    return {
      label,
      layout: SCAN,
      compute: {
        module: scanSource,
        entryPoint,
        constants: {
          SCAN_BUCKETS: i === 0 ? 1 : 0,
          SCAN_DATA_OFFSET: level.dataOffset,
          SCAN_COUNT: level.count,
          SCAN_SUMS_OFFSET: level.sumsOffset,
        },
      },
    };
  };
  return {
    count: {
      label: 'mcpm-agent-sort-count',
      layout: ROWS,
      compute: { module: countSource, entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    dest: {
      label: 'mcpm-agent-sort-dest',
      layout: ROWS,
      compute: { module: destSource, entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    scatter: {
      label: 'mcpm-agent-sort-scatter',
      layout: [AGENT_SORT_UNIFORM_LAYOUT, AGENT_SORT_SCATTER_LAYOUT],
      compute: { module: scatterSource, entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    scan: levels.map((_, i) => ({
      scan: scanSpec(`mcpm-agent-sort-scan-${i}`, 'scanBlock', i),
      add: scanSpec(`mcpm-agent-sort-scan-add-${i}`, 'addBlockSums', i),
    })),
  };
}
