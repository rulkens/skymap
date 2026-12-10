// mcpm/agentSort/scatter.wesl — moves one lane's rows to their destinations in the scratch
// lane; the host copies the range back. Destinations are a permutation of [nData, nRun),
// so every scratch row in the range is written exactly once.

import package::mcpm::agentSort::io::sortInfo;
import package::mcpm::agentSort::io::sortDest;
import package::mcpm::agentSort::io::lane;
import package::mcpm::agentSort::io::laneScratch;
import package::mcpm::agentSort::key::SORT_GROUP_SIZE;
import package::mcpm::agentSort::key::sortRow;

@compute @workgroup_size(SORT_GROUP_SIZE)
fn cs(
  @builtin(global_invocation_id) globalId: vec3<u32>,
  @builtin(num_workgroups) groups: vec3<u32>,
) {
  let row = sortRow(globalId, groups);
  if (row >= sortInfo.nRun) { return; }
  laneScratch[sortDest[row]] = lane[row];
}
