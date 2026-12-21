/** A growable vertex buffer and the CPU image written into it; both sized to at least the largest frame so far. */
export type OutlineStage = { buffer: GPUBuffer; data: Float32Array };
