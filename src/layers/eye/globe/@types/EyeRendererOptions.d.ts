/** The render pass the eye draws into, as its host sets it up. */
export type EyeRendererOptions = {
  /** Linear HDR: the eye writes scene radiance, the host tone-maps. */
  readonly colorFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly sampleCount: number;
  /** The host's depth convention: true clears depth to 0 and keeps the greater value. */
  readonly reversedZ: boolean;
};
