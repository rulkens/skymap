/** The group numbers some shader of `T` (one shader or an array) binds variables in. */
export type ShaderGroups<T> = (T extends readonly (infer E)[] ? E : T) extends infer S
  ? S extends { readonly bindings: infer B }
    ? keyof B & number
    : never
  : never;
