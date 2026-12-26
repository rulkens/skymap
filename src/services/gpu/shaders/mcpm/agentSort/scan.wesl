// mcpm/agentSort/scan.wesl — an in-place exclusive prefix sum of the bucket counts, any
// length. One level scans blocks of SORT_GROUP_SIZE and writes each block's total to
// blockSums; the host scans those totals as the next level, until one block remains, then
// adds each level's scanned totals back down (createAgentSort). Level 0's data is the
// bucket table, every later level's a range of blockSums: the overrides pick which, since
// a ptr<storage> parameter needs the unrestricted_pointer_parameters language feature.
// The host spills blocks into y past maxComputeWorkgroupsPerDimension, so the only bucket
// ceiling is that limit squared times SORT_GROUP_SIZE: a thin box (x = 8) of an f16 grid at
// 4 GiB already reaches 2^24 buckets, 65,536 level-0 blocks.

import package::mcpm::agentSort::io::bucketOffsets;
import package::mcpm::agentSort::io::blockSums;
import package::mcpm::agentSort::key::SORT_GROUP_SIZE;

// No defaults: createAgentSort sets all four per level.
override SCAN_BUCKETS: bool;     // true: the data is bucketOffsets; false: blockSums
override SCAN_DATA_OFFSET: u32;  // the data's first entry in blockSums (unused for buckets)
override SCAN_COUNT: u32;        // entries in the data
override SCAN_SUMS_OFFSET: u32;  // where this level writes its block totals in blockSums

var<workgroup> partial: array<u32, SORT_GROUP_SIZE>;

fn blockIndex(block: vec3<u32>, groups: vec3<u32>) -> u32 {
  return block.x + block.y * groups.x;
}

fn loadScanned(index: u32) -> u32 {
  if (SCAN_BUCKETS) { return bucketOffsets[index]; }
  return blockSums[SCAN_DATA_OFFSET + index];
}

fn storeScanned(index: u32, value: u32) {
  if (SCAN_BUCKETS) { bucketOffsets[index] = value; } else { blockSums[SCAN_DATA_OFFSET + index] = value; }
}

@compute @workgroup_size(SORT_GROUP_SIZE)
fn scanBlock(
  @builtin(local_invocation_index) slot: u32,
  @builtin(workgroup_id) workgroup: vec3<u32>,
  @builtin(num_workgroups) groups: vec3<u32>,
) {
  let block = blockIndex(workgroup, groups);
  let index = block * SORT_GROUP_SIZE + slot;
  var value = 0u;
  if (index < SCAN_COUNT) { value = loadScanned(index); }
  partial[slot] = value;
  workgroupBarrier();
  // Hillis-Steele: after the stride-s round, partial[slot] sums the 2s entries ending at slot.
  for (var stride = 1u; stride < SORT_GROUP_SIZE; stride = stride * 2u) {
    var addend = 0u;
    if (slot >= stride) { addend = partial[slot - stride]; }
    workgroupBarrier();
    partial[slot] = partial[slot] + addend;
    workgroupBarrier();
  }
  if (index < SCAN_COUNT) { storeScanned(index, partial[slot] - value); }
  // A spilled dispatch can run whole blocks past the data; they must not write a total.
  if (slot == SORT_GROUP_SIZE - 1u && block * SORT_GROUP_SIZE < SCAN_COUNT) {
    blockSums[SCAN_SUMS_OFFSET + block] = partial[slot];
  }
}

@compute @workgroup_size(SORT_GROUP_SIZE)
fn addBlockSums(
  @builtin(local_invocation_index) slot: u32,
  @builtin(workgroup_id) workgroup: vec3<u32>,
  @builtin(num_workgroups) groups: vec3<u32>,
) {
  let block = blockIndex(workgroup, groups);
  let index = block * SORT_GROUP_SIZE + slot;
  if (index >= SCAN_COUNT) { return; }
  storeScanned(index, loadScanned(index) + blockSums[SCAN_SUMS_OFFSET + block]);
}
