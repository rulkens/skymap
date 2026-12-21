/** Where the band pattern stands at one instant (`bandMotionAt`). */
export type BandMotion = {
  /** 0..1 and back: how far the flow's stages have swung on from a stretch's own calm. */
  readonly swing: number;
  /** How far the pattern has slid round the oval, in tiles, 0..1. */
  readonly driftTiles: number;
};
