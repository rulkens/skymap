import type { BandExtinctionPerAv } from '../@types/catalog/BandExtinctionPerAv';
import type { GalaxyCatalogId } from '../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';

// Schlafly & Finkbeiner 2011 (ApJ 737, 103), Table 6, the R_V = 3.1 column (EXTINCTION_BUILD_RV):
// A_b / E(B−V)_SFD for an F99 law. A_b / A_V = that / Landolt V's 2.742, the same table's A_V.
const LANDOLT_V = 2.742;

/** Per source with observed magnitudes; a source not listed is stored as published (2MRS is
 *  already corrected, DESI ships dereddened fluxes). Slots follow each parser's band mapping. */
export const GALAXY_BAND_EXTINCTION_PER_AV: Readonly<
  Partial<Record<GalaxyCatalogId, BandExtinctionPerAv>>
> = {
  sdss: {
    magU: 4.239 / LANDOLT_V,
    magG: 3.303 / LANDOLT_V,
    magR: 2.285 / LANDOLT_V,
    magI: 1.698 / LANDOLT_V,
    magZ: 1.263 / LANDOLT_V,
  },
  // GLADE: B in g, 2MASS J/H/K in r/i/z, u empty. Table 6 has no 2MASS rows; UKIRT J/H/K stand in.
  glade: {
    magU: 0,
    magG: 3.626 / LANDOLT_V,
    magR: 0.709 / LANDOLT_V,
    magI: 0.449 / LANDOLT_V,
    magZ: 0.302 / LANDOLT_V,
  },
  // Milliquas: POSS photographic B in g, R in r. Table 6 has no photographic rows; Landolt B, R stand in.
  milliquas: {
    magU: 0,
    magG: 3.626 / LANDOLT_V,
    magR: 2.169 / LANDOLT_V,
    magI: 0,
    magZ: 0,
  },
};
