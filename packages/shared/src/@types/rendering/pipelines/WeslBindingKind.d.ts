/**
 * What a linked shader declares for one `@group @binding var`: all a layout entry needs except
 * what WGSL cannot say (a non-filterable float texture, a dynamic offset: `BindingOverride`).
 * The generated declarations type a shader's `bindings` with this, minus `visibility`.
 */
export type WeslBindingKind = {
  readonly binding: number;
} & (
  | { readonly kind: 'uniform'; readonly type: string }
  | { readonly kind: 'storage'; readonly type: string; readonly access: 'read' | 'read_write' }
  | {
      readonly kind: 'texture';
      readonly viewDimension: GPUTextureViewDimension;
      readonly sampleType: GPUTextureSampleType;
      readonly multisampled: boolean;
    }
  | {
      readonly kind: 'storageTexture';
      readonly format: GPUTextureFormat;
      readonly access: GPUStorageTextureAccess;
      readonly viewDimension: GPUTextureViewDimension;
    }
  | { readonly kind: 'sampler'; readonly type: GPUSamplerBindingType }
  | { readonly kind: 'externalTexture' }
);
