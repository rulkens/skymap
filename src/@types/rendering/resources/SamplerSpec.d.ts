/** A sampler as data. `sampler(device, spec)` makes one object per spec per device. */
export type SamplerSpec = {
  readonly kind: 'sampler';
  readonly label: string;
  readonly descriptor: Omit<GPUSamplerDescriptor, 'label'>;
};
