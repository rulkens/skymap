/** The render knobs this builder reads — a structural subset of the tool's RenderSettings. */
export type FieldHeaderRenderLanes = {
  readonly hiiNearFadeStart: number;
  readonly hiiNearFadeEnd: number;
  readonly starGrainWarpAmp: number;
  /** TEMPORARY (Task 3 folds these into constants): mip-level bias, footprint min/max blend, final-term multiplier. */
  readonly starGrainLodBias: number;
  readonly starGrainFootprintAniso: number;
  readonly starGrainMean: number;
};
