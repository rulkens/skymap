import { PALETTE_IDS } from '../../../../../packages/shared/src/data/volume/scalarFieldPalettes';
import { writeInterstellarDustLook } from '../../state/interstellarDust/slice';
import type { InterstellarDustView } from '../../@types/InterstellarDustView';
import type { DustSelectRow } from '../@types/DustSelectRow';
import { dustSelectRow } from '../utils/dustSelectRow';

/** The selects each view adds after the View select; extinction and glow have none. */
export const DUST_SELECT_ROWS: Readonly<Record<InterstellarDustView, readonly DustSelectRow[]>> = {
  extinction: [],
  glow: [],
  density: [
    dustSelectRow({
      label: 'Palette',
      title: 'Colour map of the density view',
      options: PALETTE_IDS,
      read: ({ dust }) => dust.density.paletteId,
      write: (paletteId) => writeInterstellarDustLook({ look: 'density', patch: { paletteId } }),
    }),
  ],
};
