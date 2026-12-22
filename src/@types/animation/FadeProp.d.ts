import type { FadeValueOf } from './FadeValueOf';
import type { ShowKey } from './ShowKey';

/** The handed fade value of a pass, as a prop: required once `K` is narrowed, optional on the
 * erased type. `FadeParam` is the trailing-argument form planners and computes still take. */
export type FadeProp<K extends ShowKey> = [ShowKey] extends [K]
  ? { readonly fade?: FadeValueOf<K> }
  : { readonly fade: FadeValueOf<K> };
