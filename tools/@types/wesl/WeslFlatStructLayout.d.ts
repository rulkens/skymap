/** What `weslStructLayout` reports for one WGSL struct: its top-level fields, flat. */
export type WeslFlatStructLayout = {
  /** Declaration order; `offset` and `size` in bytes. */
  readonly fields: readonly {
    readonly name: string;
    readonly type: string;
    readonly offset: number;
    readonly size: number;
  }[];
  /** The struct's byte size under the address space's rounding rule. */
  readonly size: number;
};
