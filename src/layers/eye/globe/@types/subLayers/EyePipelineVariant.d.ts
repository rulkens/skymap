/** How an eye pipeline departs from the opaque default (`EyeSubLayerContext.pipeline`). */
export type EyePipelineVariant = {
  /** A third vertex buffer at location 2, one vec3 per vertex (shaders/eye/vertexFibre.wesl). */
  readonly fibres?: boolean;
  /** Premultiplied-alpha blending over what is drawn, depth tested but not written; for a draw
   * marked `blended`, which the renderer records after every opaque draw. */
  readonly blended?: boolean;
};
