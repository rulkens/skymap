/** The part of a bake's JSON sidecar the bench reads (bakeGanglionChain.py writes it): its
 * `synapses`, a note plus lists of contacts, each a presynaptic and a postsynaptic point, the file's µm. */
export type CellSidecar = {
  readonly synapses?: Readonly<
    Record<
      string,
      string | readonly { readonly pre: readonly number[]; readonly post: readonly number[] }[]
    >
  >;
};
