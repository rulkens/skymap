import { DEFAULT_STAR_SIZE_PX } from '../defaults';
import type { StarCatalogSettings } from '../../@types/StarCatalogSettings';

export const initialState: StarCatalogSettings = {
  enabled: true,
  sizePx: DEFAULT_STAR_SIZE_PX,
  brightness: 1.0, // identity on the shader's calibrated STAR_FLUX_EXPOSURE baseline
  // Tuned as a PAIR: a coarser cut exposes the octree's box lattice as faceted seams and a
  // wider aggregate glow hides them (1.0 = a glow exactly fills its box). Move one alone
  // and you get either a visible lattice or a soft, aggregate-heavy far field.
  refineThreshold: 0.16,
  glowOverlap: 3.0,
  // Eye-tuned; mid sits under the log-line between the ends, dimming the few-kpc clump.
  exposureNearX: 2,
  exposureMidX: 18,
  exposureFarX: 28,
  // Discarding, not spreading, the excess: spread light is what makes a near
  // sub-threshold aggregate read as box-filling fog around the Sun.
  aggregateIntensityCap: 0.06,
  chunkSlotsOverride: null,
  items: {
    gaiaStars: { enabled: true, labelEnabled: true },
    famousStar: { enabled: true, labelEnabled: true },
    sun: { enabled: true, labelEnabled: true },
    sStar: { enabled: true, labelEnabled: true },
  },
};
