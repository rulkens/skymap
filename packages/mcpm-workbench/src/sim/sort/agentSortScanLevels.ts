import type { AgentSortScanLevels } from '../../../@types/sim/AgentSortScanLevels';
import { AGENT_SORT_GROUP_SIZE } from './agentSortGroupSize.constant';

/** Scan levels over `bucketCount` buckets, until one block of AGENT_SORT_GROUP_SIZE remains. */
export function agentSortScanLevels(bucketCount: number): AgentSortScanLevels {
  const levels = [{ dataOffset: 0, count: bucketCount, sumsOffset: 0 }];
  for (let below = levels[0]!; below.count > AGENT_SORT_GROUP_SIZE; below = levels.at(-1)!) {
    const blocks = Math.ceil(below.count / AGENT_SORT_GROUP_SIZE);
    levels.push({
      dataOffset: below.sumsOffset,
      count: blocks,
      sumsOffset: below.sumsOffset + blocks,
    });
  }
  return { levels, blockSumsLength: levels.at(-1)!.sumsOffset + 1 };
}
