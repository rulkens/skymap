/** The fields of a `galaxy_dust.seed.json` row the trace view reads. */
export type GalaxyDustSeedRow = {
  readonly id: string;
  readonly name: string;
  readonly centrePx?: readonly [number, number];
  readonly discRadiusPx: number;
  readonly files: readonly { readonly name: string; readonly role: string }[];
};
