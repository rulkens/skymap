import type { AuroraBand } from './AuroraBand';

/**
 * Where the band slot keeps the band it baked: the slot's own value is the seed, since the bake
 * is its commit. Only the slot writes it; the rows read it at draw time and never keep it.
 */
export type BandHolder = {
  current: AuroraBand | null;
};
