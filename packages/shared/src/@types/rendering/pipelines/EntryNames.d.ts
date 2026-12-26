type RowsOfGroup<Group> = Group extends object ? Group[keyof Group] : never;

type RowsOf<S> = S extends { readonly bindings: infer B } ? RowsOfGroup<B[keyof B]> : never;

type NamesOfRow<Row> = Row extends { readonly entries: infer N } ? N & string : never;

/** The entry-point names `bindGroupLayoutOf`'s `entry` option accepts: those some variable of `T` (one shader or an array) is reached from. */
export type EntryNames<T> = NamesOfRow<RowsOf<T extends readonly (infer E)[] ? E : T>>;
