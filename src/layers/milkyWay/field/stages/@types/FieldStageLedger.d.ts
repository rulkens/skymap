import type { GalaxyFieldStageName } from './GalaxyFieldStageName';

/**
 * What the stage table remembers between frames: each row's last-run key and a token that is
 * replaced whenever the row runs, which is how a downstream row sees its upstream move.
 */
export type FieldStageLedger = {
  readonly keys: Map<GalaxyFieldStageName, readonly unknown[]>;
  readonly tokens: Map<GalaxyFieldStageName, object>;
};
