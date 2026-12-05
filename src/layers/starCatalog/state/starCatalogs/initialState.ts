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
  // ABSOLUTE exposures the scale ramp targets at its near / mid / far anchors, eye-tuned.
  // `starExposureRamp` divides them by SHADER_BAKED_NEAR_EXPOSURE, so near is relative to
  // the shader's baseline, not identity. Mid sits under the log-line between the ends: a
  // dip at the few-kpc clump.
  exposureNearX: 2,
  exposureMidX: 18,
  exposureFarX: 28,
  // Peak cap on AGGREGATE glows only (leaves stay uncapped). Light above it is DISCARDED,
  // not conserved: spreading it, as glowOverlap does, is exactly what makes a near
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
