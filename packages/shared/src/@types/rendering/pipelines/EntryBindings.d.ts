import type { GroupBindings } from './GroupBindings';

type EntriesOf<Row> = Row extends { readonly entries: infer N } ? N : string;

/** The names in group `G` of `S` that entry `E` reaches (a row with no `entries` counts as reached). */
type Reached<S, G extends number, E extends string> = S extends { readonly bindings: infer B }
  ? G extends keyof B
    ? keyof { [K in keyof B[G] as E extends EntriesOf<B[G][K]> ? K : never]: 0 }
    : never
  : never;

/**
 * The variables of group `G` that entry point `E` reaches in whichever shader of `T` has it: the
 * bindings of `bindGroupLayoutOf(..., { entry })`. Judged per shader, because a variable both
 * stages of a pipeline declare is merged into one row that names only the first stage's entries.
 */
export type EntryBindings<T, G extends number, E extends string> = Pick<
  GroupBindings<T, G>,
  Reached<T extends readonly (infer S)[] ? S : T, G, E> & keyof GroupBindings<T, G>
>;
