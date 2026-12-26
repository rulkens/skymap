// mcpm/agentSort/key.wesl — the row and brick indexing every row pass of the sort shares.

import package::mcpm::agentSort::io::sortInfo;
import package::mcpm::agentSort::io::posX;
import package::mcpm::agentSort::io::posY;
import package::mcpm::agentSort::io::posZ;

// Invocations per workgroup, for the row passes and the scan's block; AGENT_SORT_GROUP_SIZE
// (agentSortGroupSize.constant.ts) mirrors it (dispatchSlots.parity.test.ts).
const SORT_GROUP_SIZE: u32 = 256u;

// The row an invocation sorts. The host spills past maxComputeWorkgroupsPerDimension into y;
// callers return at row >= sortInfo.nRun.
fn sortRow(globalId: vec3<u32>, groups: vec3<u32>) -> u32 {
  return sortInfo.nData + globalId.x + globalId.y * groups.x * SORT_GROUP_SIZE;
}

// Raster index of the row's brick. The clamp is load-bearing: modFloor can round a position
// to exactly the grid's dims, and an unclamped key indexes past the bucket table.
fn brickKey(row: u32) -> u32 {
  let voxel = vec3<i32>(floor(vec3<f32>(posX[row], posY[row], posZ[row])));
  let bricks = sortInfo.bricksPerAxis;
  let last = vec3<i32>(bricks) - vec3<i32>(1);
  let brick = vec3<u32>(clamp(voxel / vec3<i32>(sortInfo.brickDims), vec3<i32>(0), last));
  return brick.z * bricks.x * bricks.y + brick.y * bricks.x + brick.x;
}
