import type { CellSurface } from '../../../@types/cell/CellSurface';

/** CELL_SURFACE_CODES — each surface pattern's value of tissueFragment.wesl's `SURFACE` override
 * (surface.wesl's `surfaceHeightUm` switch); 0 is none, which compiles the relief out. */
export const CELL_SURFACE_CODES: Readonly<Record<CellSurface, number>> = {
  nucleolus: 1,
  lumps: 2,
};
