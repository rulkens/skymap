/**
 * Slots of the bloom renderers' one uniform buffer. Every draw writes and binds its OWN slot:
 * `queue.writeBuffer` is not ordered against `submit` within a frame, so a slot shared by two
 * draws feeds both the last write. Downsample and upsample both touch levels 1..3 with
 * different texel sizes, hence separate runs; `downsample` and `upsample` are plus the level.
 */
export const BLOOM_SLOTS = {
  bright: 0,
  downsample: 0,
  upsample: 5,
  fold: { bloom: 9, streak: 10, veil: 11 },
  count: 12,
} as const;
