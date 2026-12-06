import { GALAXY_BAND_EXTINCTION_PER_AV } from './galaxyBandExtinctionPerAv';
import { tullyDiameterKpc } from '../utils/math/tullyDiameterKpc';
import { dustColumnTau } from '../volumes/dust/dustColumnTau';
import { GAL_TO_EQ_MATRIX } from '../../src/data/superGalacticTransform';
import { SCALE_UNITS } from '../../src/data/scaleUnits';
import { raDecDistToCartesian } from '../../src/utils/math/raDecDistToCartesian';
import { rotateByTranspose } from '../../src/utils/math/rotateByTranspose';
import { redshiftToDistanceMpc } from '../../packages/shared/src/utils/math/redshiftToDistanceMpc';
import type { ParsedRecord } from '../parsers/common';
import type { DustBricks } from '../@types/volumes/DustBricks';

/** The record with the Milky Way's in-box dust taken out of its observed magnitudes: each band
 *  loses τ_V · A_band/A_V, so passes before the dust fold draw intrinsic brightness and the fold
 *  dims them once. A source without coefficients comes back as it went in. Every galaxy lies past
 *  the dust box, so it takes the full in-box column along its direction. */
export function dereddenGalaxyRecord(r: ParsedRecord, dust: DustBricks): ParsedRecord {
  const perAv = GALAXY_BAND_EXTINCTION_PER_AV[r.source];
  if (!perAv) return r;
  const eqPc = raDecDistToCartesian(
    r.ra,
    r.dec,
    redshiftToDistanceMpc(r.z) * SCALE_UNITS.MPC_TO_PC,
  );
  // Transposed, the galactic → equatorial rotation takes equatorial to galactic.
  const tau = dustColumnTau(dust, rotateByTranspose(GAL_TO_EQ_MATRIX, eqPc));
  const magG = r.magG - tau * perAv.magG;
  return {
    ...r,
    magU: r.magU - tau * perAv.magU,
    magG,
    magR: r.magR - tau * perAv.magR,
    magI: r.magI - tau * perAv.magI,
    magZ: r.magZ - tau * perAv.magZ,
    // GLADE's size is Tully on its B, so the intrinsic B gives the intrinsic size.
    diameterKpc: r.source === 'glade' ? tullyDiameterKpc(magG, r.z) : r.diameterKpc,
  };
}
