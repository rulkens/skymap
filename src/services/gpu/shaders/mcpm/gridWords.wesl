// mcpm/gridWords.wesl — propagate's grid access through io.wesl's word views, so every
// add is exact: a compare-exchange loop on the 32-bit word holding the voxel (WebGPU has
// no float atomics). Racy adds lost updates, far more once agents are sorted, and agents'
// racy +0 deposit writes likely erased catalog deposits in the same voxel; these adds are
// exact (figures: docs/RENDERER.md, "Racy non-atomic MCPM grid adds"). f16 packs voxel i
// into the low half of word i >> 1 when i is even; f32 is one voxel per word, by bitcast.
// Grid dims are multiples of 8 (GridBox.dims), so a grid is always a whole number of words.

import package::mcpm::io::depositWords;
import package::mcpm::io::depositOutWords;
import package::mcpm::io::traceWords;
import package::mcpm::grid::inGrid;
import package::mcpm::grid::voxelIndex;

// No default: the harness sets it from the grid element (true = f16).
override GRID_ELEM_PACKED: bool;

fn wordIndex(flatIndex: u32) -> u32 {
  return select(flatIndex, flatIndex >> 1u, GRID_ELEM_PACKED);
}

// Bit offset of the voxel's half within its word; 0 when unpacked.
fn halfShift(flatIndex: u32) -> u32 {
  return select(0u, (flatIndex & 1u) * 16u, GRID_ELEM_PACKED);
}

fn wordValue(word: u32, flatIndex: u32) -> f32 {
  if (GRID_ELEM_PACKED) { return unpack2x16float(word >> halfShift(flatIndex)).x; }
  return bitcast<f32>(word);
}

// The word with 'amount' added to the voxel's value. The neighbour's 16 bits are copied
// through as bits, never re-packed through a float.
fn addedWord(word: u32, flatIndex: u32, amount: f32) -> u32 {
  let sum = wordValue(word, flatIndex) + amount;
  if (!GRID_ELEM_PACKED) { return bitcast<u32>(sum); }
  let shift = halfShift(flatIndex);
  let halfBits = pack2x16float(vec2<f32>(sum, 0.0)) & 0xFFFFu;
  return (word & ~(0xFFFFu << shift)) | (halfBits << shift);
}

fn loadDepositWord(voxel: vec3<i32>) -> f32 {
  if (!inGrid(voxel)) { return 0.0; }
  let flatIndex = voxelIndex(voxel);
  return wordValue(atomicLoad(&depositWords[wordIndex(flatIndex)]), flatIndex);
}

// On a frozen step slot 1 holds the converged field, what decay seeds the trace dither from.
fn loadDepositOutWord(voxel: vec3<i32>) -> f32 {
  if (!inGrid(voxel)) { return 0.0; }
  let flatIndex = voxelIndex(voxel);
  return wordValue(depositOutWords[wordIndex(flatIndex)], flatIndex);
}

// The two add loops differ only in their buffer: a ptr<storage> parameter would need the
// unrestricted_pointer_parameters language feature.
fn addDepositWord(voxel: vec3<i32>, amount: f32) {
  if (!inGrid(voxel)) { return; }
  let flatIndex = voxelIndex(voxel);
  let word = wordIndex(flatIndex);
  var old = atomicLoad(&depositWords[word]);
  loop {
    let swap = atomicCompareExchangeWeak(&depositWords[word], old, addedWord(old, flatIndex, amount));
    if (swap.exchanged) { break; }
    old = swap.old_value;
  }
}

fn addTraceWord(voxel: vec3<i32>, amount: f32) {
  if (!inGrid(voxel)) { return; }
  let flatIndex = voxelIndex(voxel);
  let word = wordIndex(flatIndex);
  var old = atomicLoad(&traceWords[word]);
  loop {
    let swap = atomicCompareExchangeWeak(&traceWords[word], old, addedWord(old, flatIndex, amount));
    if (swap.exchanged) { break; }
    old = swap.old_value;
  }
}
