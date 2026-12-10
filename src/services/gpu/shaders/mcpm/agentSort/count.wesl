// mcpm/agentSort/count.wesl — counts the rows per brick; each row keeps its rank within the
// brick, so dest needs no second atomic and rows of one brick never collide.

import package::mcpm::agentSort::io::sortInfo;
import package::mcpm::agentSort::io::bucketCounts;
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
  sortDest[row] = atomicAdd(&bucketCounts[brickKey(row)], 1u);
}
