import type { COSMO, NEAR0 } from '../../../../services/engine/frame/slabs';

/** The slab fixes the ring-pick depth convention and format; a mismatch invalidates the pick encoder. */
export type StructureMarkerRingPickOptions = {
  readonly slab: typeof NEAR0 | typeof COSMO;
};
