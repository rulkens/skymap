/**
 * The agent counting sort as data (mcpm/agentSort/): layouts per pass, and the
 * pipeline specs, whose scan constants vary with the brick count.
 */
import type { ComputePipelineSpec } from '../../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { AgentSortScanLevels } from '../../../@types/sim/AgentSortScanLevels';
import { bindGroupLayoutOf } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import countSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/count.wesl?static';
import scanSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scan.wesl?static';
import destSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/dest.wesl?static';
import scatterSource from '../../../../../src/services/gpu/shaders/mcpm/agentSort/scatter.wesl?static';

// Count and dest read the same rows but name the bucket buffer differently (counts, then offsets).
export const AGENT_SORT_UNIFORM_LAYOUT = bindGroupLayoutOf(countSource, 0);
export const AGENT_SORT_COUNT_LAYOUT = bindGroupLayoutOf(countSource, 1);
export const AGENT_SORT_DEST_LAYOUT = bindGroupLayoutOf(destSource, 1);
export const AGENT_SORT_SCAN_LAYOUT = bindGroupLayoutOf(scanSource, 1);
export const AGENT_SORT_SCATTER_LAYOUT = bindGroupLayoutOf(scatterSource, 1);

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
      layout: [AGENT_SORT_UNIFORM_LAYOUT, AGENT_SORT_COUNT_LAYOUT],
      compute: { module: countSource, entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    dest: {
      label: 'mcpm-agent-sort-dest',
      layout: [AGENT_SORT_UNIFORM_LAYOUT, AGENT_SORT_DEST_LAYOUT],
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
