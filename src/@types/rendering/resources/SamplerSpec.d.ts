/**
 * A sampler as data; `sampler(device, spec)` makes one `GPUSampler` per spec object per device, so
 * declare each as a module const. Never changes after creation.
 */
export type SamplerSpec = {
  readonly kind: 'sampler';
  readonly label: string;
  readonly descriptor: Omit<GPUSamplerDescriptor, 'label'>;
};
