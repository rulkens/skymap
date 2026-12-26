/** The pick ribbons' instance columns, one record per centreline segment, grouped by stream in meta order. */
export type StellarStreamRibbons = {
  /** The segment's ends and half-width (Mpc), and its stream index: the ribbon pick's vertex fields. */
  readonly columns: {
    readonly aWorld: Float32Array;
    readonly bWorld: Float32Array;
    readonly halfWidthMpc: Float32Array;
    readonly stream: Uint32Array;
  };
  readonly count: number;
  /** Per stream, its first segment and segment count: what a draw of that stream alone covers. */
  readonly ranges: readonly { readonly first: number; readonly count: number }[];
};
