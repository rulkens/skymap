/** `BindingOverride` without the per-kind narrowing: `bindGroupLayoutOf` reads the fields its kind has. */
export type LooseBindingOverride = {
  readonly visibility?: number;
  readonly sampleType?: GPUTextureSampleType;
  readonly type?: GPUSamplerBindingType;
  readonly hasDynamicOffset?: boolean;
};
