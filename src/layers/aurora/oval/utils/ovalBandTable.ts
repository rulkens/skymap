/**
 * ovalBandTable — the forecast grid reduced to what places and lights the curtains
 * (`OvalBandTable`). The grid is a probability on a 1-degree grid: it says where the band lies,
 * how wide, how likely and so how bright, and how disturbed. It never draws a curtain: the
 * curtains' shapes come from the baked band pattern, which this table only positions and dims.
 */

import type { OvalBandTable } from '../@types/OvalBandTable';
import type { OvalFrame } from '../@types/OvalFrame';
import { smoothstep } from '../../../../utils/math/smoothstep';
import { OVAL_BAND_SECTORS } from '../data/ovalGrid.constants';
import { fillRing } from './fillRing';
import { ovalBandSectors } from './ovalBandSectors';
import { ovalFrame } from './ovalFrame';
import { smoothRing } from './smoothRing';

/** The band is lit from the first peak probability up, fully at the second, dark below. */
const LIT_FROM = 0.04;
const LIT_FULLY = 0.2;
/** Peak probabilities mapped to the calmest and the most disturbed curtains. */
const CALM_PROBABILITY = 0.08;
const DISTURBED_PROBABILITY = 0.35;
/** A sector the band does not reach takes its ridge and width from its neighbours. */
const PRESENT_PEAK = 0.03;
const ROW_FLOATS = 4;

export function ovalBandTable(oval: Uint8Array): OvalBandTable {
  const frames: [OvalFrame, OvalFrame] = [ovalFrame(oval, 1), ovalFrame(oval, -1)];
  const rows = OVAL_BAND_SECTORS + 1;
  const table = new Float32Array(2 * rows * ROW_FLOATS);
  frames.forEach((frame, hemisphere) => {
    const sectors = ovalBandSectors(oval, frame, OVAL_BAND_SECTORS);
    const present = sectors.map((sector) => sector.peak >= PRESENT_PEAK);
    // No band in this hemisphere: its rows stay zero, which lights nothing.
    if (!present.some(Boolean)) return;
    const ring = (values: readonly number[]): number[] => smoothRing(fillRing(values, present));
    const ridge = ring(sectors.map((sector) => sector.ridgeKm));
    const width = ring(sectors.map((sector) => sector.widthKm));
    const peak = smoothRing(sectors.map((sector) => sector.peak));
    for (let row = 0; row < rows; row += 1) {
      const sector = row % OVAL_BAND_SECTORS;
      const at = (hemisphere * rows + row) * ROW_FLOATS;
      table[at] = ridge[sector]!;
      table[at + 1] = width[sector]!;
      table[at + 2] = smoothstep(LIT_FROM, LIT_FULLY, peak[sector]!);
      table[at + 3] = smoothstep(CALM_PROBABILITY, DISTURBED_PROBABILITY, peak[sector]!);
    }
  });
  return { frames, table };
}
