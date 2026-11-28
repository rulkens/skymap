/** An uploaded eye mesh: position, normal and index buffers, in that order. */
export type EyeGpuMesh = { readonly buffers: readonly GPUBuffer[]; readonly indexCount: number };
