/** One `drawPoints` call's uniform buffer, bind group and grow-only instance buffer, reused across submits. */
export type PointSlot = {
  uniformBuffer: GPUBuffer;
  bindGroup: GPUBindGroup;
  instanceBuffer: GPUBuffer | null;
  // Allocated instance-buffer size in BYTES, NOT instance count. A slot is keyed
  // by CALL ORDER (pointCursor), not by caller, so the SAME slot can be claimed
  // by a different-STRIDE variant across submits (a 16-byte scene-star batch one
  // submit, a 20-byte glint batch the next). Tracking bytes — not count — lets the
  // grow check catch a stride widening that a count-only check would miss.
  byteCapacity: number;
};
