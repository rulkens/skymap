/**
 * AgentSortScanLevels — the multi-level layout of the sort's exclusive scan. Level 0's data is
 * the bucket table; each later level's is the previous level's block totals, at `dataOffset`
 * in blockSums. Each level writes its own totals at `sumsOffset`; the last level is one block.
 */
export type AgentSortScanLevels = {
  readonly levels: readonly {
    readonly dataOffset: number;
    readonly count: number;
    readonly sumsOffset: number;
  }[];
  /** blockSums entries every level's totals need, the top level's single total included. */
  readonly blockSumsLength: number;
};
