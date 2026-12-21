import type { WeslBinding } from './WeslBinding';

/** A binding row with the WGSL variable name it came from. */
export type NamedWeslBinding = WeslBinding & { readonly name: string };
