/** Which panel sections and groups are open, by fold key (`foldKeyOf`). */
export type FoldsSlice = {
  readonly open: Readonly<Record<string, boolean>>;
};
