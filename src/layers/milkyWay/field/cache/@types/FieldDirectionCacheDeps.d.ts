export type FieldDirectionCacheDeps = {
  readonly makeShader: (code: string, label: string) => GPUShaderModule;
  /** The emission cubes' format: the live field and dig targets'. */
  readonly hdrFormat: GPUTextureFormat;
  /** The tau cube's and the scratch transmit's format: the live dust map's. */
  readonly dustMapFormat: GPUTextureFormat;
};
