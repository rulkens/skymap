// mcpm/agentSort/dest.wesl — turns each row's rank into its destination row. Runs before
// any scatter: scattering the x lane moves positions, and brickKey would then read another
// row's agent.

import package::mcpm::agentSort::io::sortInfo;
import package::mcpm::agentSort::io::bucketOffsets;
import package::mcpm::agentSort::io::sortDest;
import package::mcpm::agentSort::key::SORT_GROUP_SIZE;
import package::mcpm::agentSort::key::sortRow;
import package::mcpm::agentSort::key::brickKey;

@compute @workgroup_size(SORT_GROUP_SIZE)
fn cs(
  @builtin(global_invocation_id) globalId: vec3<u32>,
  @builtin(num_workgroups) groups: vec3<u32>,
) {
  let row = sortRow(globalId, groups);
  if (row >= sortInfo.nRun) { return; }
  sortDest[row] = sortInfo.nData + bucketOffsets[brickKey(row)] + sortDest[row];
}
