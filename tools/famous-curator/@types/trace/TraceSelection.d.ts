/** What keys act on. */
export type TraceSelection = {
  readonly curve: number | null;
  readonly node: number | null;
  /** The selected outline's place in the centre list. */
  readonly ellipse: number | null;
  /** A join or a parent waiting for the second curve to be clicked. */
  readonly pending: 'join' | 'parent' | null;
  /** Points of the curve being drawn; null when not drawing. */
  readonly draft: readonly import('../../../@types/galaxyStructure/TraceMark').TraceMark[] | null;
};
