/** The colours of one wordmark file: the word's fill, the ring's core and end colours, and the front arc's halo. */
export type WordmarkInk = {
  word: string;
  fade: readonly [string, string];
  halo: string;
};
