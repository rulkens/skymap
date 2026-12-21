/** One pipeline's compile on one device: the promise jobs await, and what a frame gate reads. */
export type PipelineCompile = {
  readonly promise: Promise<GPURenderPipeline | GPUComputePipeline>;
  value: GPURenderPipeline | GPUComputePipeline | null;
  failed: boolean;
};
