/** Which entry point of a bake shader a pipeline spec is for. */
export type BandBakeEntryOptions<Entry extends string> = {
  readonly entry: Entry;
};
