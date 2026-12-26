import type { ExtinctionVariant } from '../../@types/ExtinctionVariant';

/** `starCatalogPipeline`'s options. */
export type StarCatalogPipelineOptions = {
  readonly label: string;
  /** `fs` knees the summed colour; `fsLinear` leaves it for the upsample pass to knee. */
  readonly entryPoint: 'fs' | 'fsLinear';
  /** `plain` swaps in the entries that reach no extinction binding, and drops its group. */
  readonly variant: ExtinctionVariant;
  readonly targetFormat: GPUTextureFormat;
};
