import type { WeslBindingKind } from './WeslBindingKind';

/** A linked `?static` shader with its bindings (the generated declarations drop `visibility`): what `bindGroupLayoutOf` reads. */
export type BoundShader = {
  readonly label: string;
  readonly bindings: {
    readonly [group: number]: {
      readonly [name: string]: WeslBindingKind & { readonly entries?: string };
    };
  };
};
