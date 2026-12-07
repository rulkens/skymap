/** The render knobs this builder reads — a structural subset of the tool's RenderSettings. */
export type FieldHeaderRenderLanes = {
  readonly hiiNearFadeStart: number;
  readonly hiiNearFadeEnd: number;
  readonly starGrainWarpAmp: number;
  readonly hiiQuadCap: number;
  readonly cutFloor: number;
  readonly dustCutFloor: number;
};
