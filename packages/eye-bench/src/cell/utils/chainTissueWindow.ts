import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { CHAIN_PATH_UM } from '../data/chainPathUm.constant';
import { CHAIN_WINDOW_REACH } from '../data/chainWindowReach.constant';
import { EYE_FROM_CELL } from '../data/eyeFromCell.constant';

/** The retina's window in front of the chain (`EyeDrawFlags.tissueWindow`): its path mapped into
 * the eye as the cells are (`EYE_FROM_CELL`), its reaches grown by `reveal` (`chainRevealOf`), so
 * the window opens round the cells as they fade in. */
export function chainTissueWindow(reveal: number): NonNullable<EyeDrawFlags['tissueWindow']> {
  const pathMm = CHAIN_PATH_UM.map(
    ([x, y, z]) =>
      EYE_FROM_CELL.map((row) => row[0] * x + row[1] * y + row[2] * z + row[3]) as Vec3,
  );
  const { openMm, rimMm, clearMm, behindMm } = CHAIN_WINDOW_REACH;
  return {
    pathMm,
    openMm: openMm * reveal,
    rimMm: rimMm * reveal,
    clearMm: clearMm * reveal,
    behindMm,
  };
}
