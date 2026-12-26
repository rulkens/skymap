import { footprintScale } from '../../appearance/utils/footprintScale';
import { paddedRadiusMpc } from '../../appearance/utils/paddedRadiusMpc';
import type { GalaxyRow } from '../../records/@types/GalaxyRow';
import type { GalaxyCatalogSelectionRow } from '../@types/GalaxyCatalogSelectionRow';

/**
 * A galaxy's selection row: the record plus the placement core frames and rings it by. Its
 * `radiusMpc` is the radius it is DRAWN at; anything needing the true size reads `diameterKpc`.
 */
export function placedGalaxyRow(row: GalaxyRow): GalaxyCatalogSelectionRow {
  return {
    ...row,
    positionMpc: [row.x, row.y, row.z],
    radiusMpc: paddedRadiusMpc(row.diameterKpc) * footprintScale(row.source),
  };
}
