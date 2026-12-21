/** One effects set's compiled draw state: the layout its bind group uses and the cull pair. */
export type SurfaceTileVariantPipelines = {
  readonly bindGroupLayout: GPUBindGroupLayout;
  readonly pipeline: GPURenderPipeline;
  readonly mirroredPipeline: GPURenderPipeline;
  readonly bindings: readonly number[];
};
