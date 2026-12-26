/**
 * Group `G` of each shader in `Shaders`, the first declaration of a variable winning: a variable
 * both stages of a pipeline declare appears once, not as the intersection of two equal types.
 * `Taken` is what earlier shaders already declared.
 */
export type MergedGroups<
  Shaders extends readonly unknown[],
  G extends number,
  Taken = {},
> = Shaders extends readonly [infer First, ...infer Rest]
  ? MergedGroups<
      Rest,
      G,
      Taken & {
        [K in Exclude<keyof GroupOf<First, G>, keyof Taken>]: GroupOf<First, G>[K];
      }
    >
  : Taken;

type GroupOf<Shader, G extends number> = Shader extends { readonly bindings: infer B }
  ? G extends keyof B
    ? B[G]
    : {}
  : {};
