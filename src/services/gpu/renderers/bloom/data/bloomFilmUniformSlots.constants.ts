/** Slots of the film renderer's uniform buffer; `streak` is plus the iteration. See `BLOOM_SLOTS`. */
export const BLOOM_FILM_SLOTS = {
  bandCopy: 0,
  bandTexel: 1,
  streak: 2,
  veilX: 5,
  veilY: 6,
  count: 7,
} as const;
