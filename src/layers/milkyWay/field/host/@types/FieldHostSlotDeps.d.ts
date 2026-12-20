import type { FieldHostTuning } from './FieldHostTuning';
import type { GalaxyFieldHost } from './GalaxyFieldHost';

export type FieldHostSlotDeps = {
  /** The app wraps `(await createGalaxyFieldHost(...)).host`, dropping the tool's `debug`. */
  readonly create: () => Promise<GalaxyFieldHost>;
  /** Stable identity per `dust`, so an unchanged frame re-tunes nothing. */
  readonly tuningFor: (dust: boolean) => FieldHostTuning;
};
