/** The grown instance buffer and the CPU image packed into it; capacity is `packed.length / 16`. */
export type ProceduralInstancesGpu = { buffer: GPUBuffer; packed: Float32Array };
