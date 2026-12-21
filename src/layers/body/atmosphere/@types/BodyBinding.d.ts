/** One body's aerial-perspective bind groups, rebuilt only when the depth view changes. */
export type BodyBinding = {
  readonly shellUniformBuffer: GPUBuffer;
  /** Binds nothing `reconcile` replaces — the startup LUTs and three buffers. */
  readonly bakeGroup: GPUBindGroup;
  /** Bindings 0-7; only binding 8, the depth view, varies. */
  applyEntries: readonly GPUBindGroupEntry[];
  /** Last built apply group, keyed on the depth view it was built over. */
  applyGroup: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null;
  /** The probe faces' own uniform record, so `writeUniforms`' write stays the main view's alone. */
  readonly probeSkyUniformBuffer: GPUBuffer;
  probeSkyGroup: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null;
};
