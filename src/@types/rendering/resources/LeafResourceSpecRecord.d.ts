import type { LeafResourceSpec } from './LeafResourceSpec';

/** The record a `keyed` `make` returns for one key. */
export type LeafResourceSpecRecord = Readonly<Record<string, LeafResourceSpec>>;
