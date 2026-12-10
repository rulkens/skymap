// mcpm/agentSort/io.wesl — the agent counting sort's uniform and its @group(1) slots, the
// contract createAgentSort's explicit layouts are built from (AGENT_SORT_SLOTS). The sort
// reorders rows [nData, nRun) into the raster order of the 32x4x4 brick each agent sits in,
// so propagate's grid reads and CAS adds land on nearby words. Positions are in voxels.
//
// Slot 3 has two views of one buffer: the count pass adds atomically, scan and dest read
// plain. WGSL types a buffer per declaration, so each kernel imports ONE view; the linker
// emits only what a kernel reaches, and both at once fail at createShaderModule.

// 32 bytes: the vec3s align to 16, so each u32 fills the gap after one.
struct AgentSortUniforms {
  bricksPerAxis: vec3<u32>,
  nData: u32,              // the first sorted row
  brickDims: vec3<u32>,    // AGENT_SORT_BRICK
  nRun: u32,               // one past the last sorted row
};

@group(0) @binding(0) var<uniform> sortInfo: AgentSortUniforms;

@group(1) @binding(0) var<storage, read_write> posX: array<f32>;
@group(1) @binding(1) var<storage, read_write> posY: array<f32>;
@group(1) @binding(2) var<storage, read_write> posZ: array<f32>;
@group(1) @binding(3) var<storage, read_write> bucketCounts: array<atomic<u32>>;
@group(1) @binding(3) var<storage, read_write> bucketOffsets: array<u32>;
// The rank within its brick after the count pass, the destination row after dest.
@group(1) @binding(4) var<storage, read_write> sortDest: array<u32>;
@group(1) @binding(5) var<storage, read_write> blockSums: array<u32>;
// One agent lane and the scratch lane it is scattered through, then copied back from.
@group(1) @binding(6) var<storage, read_write> lane: array<f32>;
@group(1) @binding(7) var<storage, read_write> laneScratch: array<f32>;
