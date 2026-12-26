import type { EffectKind } from './EffectKind';

/** A row's kind: an Effect arm, the clip's Start, or one flyPath waypoint. Keys the registry. */
export type RowKind = EffectKind | 'start' | 'waypoint';
