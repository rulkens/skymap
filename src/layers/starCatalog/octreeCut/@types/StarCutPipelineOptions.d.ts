/** `starCutPipeline`'s options: which of `cut.wesl`'s three kernels. */
export type StarCutPipelineOptions = {
  readonly entryPoint: 'histogram' | 'pickThreshold' | 'emit';
};
