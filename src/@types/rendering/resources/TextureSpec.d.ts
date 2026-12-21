/** A texture whose current object lives in the materialised value; only a named setter replaces it. */
export type TextureSpec = {
  readonly kind: 'texture';
  readonly label: string;
  readonly descriptor: Omit<GPUTextureDescriptor, 'label'>;
};
