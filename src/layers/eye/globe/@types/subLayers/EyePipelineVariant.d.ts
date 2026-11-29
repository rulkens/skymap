/** How an eye pipeline departs from the opaque default (`EyeSubLayerContext.pipeline`). */
export type EyePipelineVariant = {
  /** A third vertex buffer at location 2, one vec3 per vertex: a muscle's fibre frame
   * (shaders/eye/vertexFibre.wesl) or the ciliary processes' coordinates (vertexCiliary.wesl). */
  readonly fibres?: boolean;
  /** With `fibres`, a fourth at location 3, one f32 per vertex: a muscle's melt into the sclera
   * (`tendonMelt`). */
  readonly melt?: boolean;
  /** The last vertex buffer (slot 2, or 4 after fibres and melt), at location 4, two f32 per vertex:
   * the baked occlusion (`surfaceOcclusion`; shaders/eye/vertexOccluded.wesl, vertexFibre.wesl). */
  readonly occluded?: boolean;
  /** After the occlusion, at location 5, one f32 per vertex: mm to a muscle's far end
   * (`muscleFarEndMm`; vertexFibre.wesl). */
  readonly farEnd?: boolean;
  /** Premultiplied-alpha blending over what is drawn, depth tested but not written; for a draw
   * marked `blended`, which the renderer records after every opaque draw. */
  readonly blended?: boolean;
  /** The sub-layer's own bind group at group 1, beside the shared group 0; the sub-layer sets it
   * before each draw. */
  readonly ownGroup?: GPUBindGroupLayout;
  /** CANDIDATE (`EyeTissueWindow.screenDoor`): the fragment's `fsScreenDoor` entry, which keeps the
   * window's tissue in the opaque pass on a share of the pixel's samples (`SAMPLE_COUNT`). */
  readonly screenDoor?: boolean;
};
