/**
 * The two textures the textured disks sample, as views the wiring binds when each lands: the
 * thumbnail atlas and the hi-res famous array. Owned by the Layer runtime (the textures are not
 * the renderer's); until both are bound `drawTexturedDisks` draws nothing.
 */
export type TexturedDiskViews = {
  atlas: GPUTextureView | null;
  hiRes: GPUTextureView | null;
};
