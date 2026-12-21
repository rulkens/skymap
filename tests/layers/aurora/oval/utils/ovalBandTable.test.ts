import { describe, expect, it } from 'vitest';

import {
  OVAL_BAND_SECTORS,
  OVAL_GRID_HEIGHT,
  OVAL_GRID_WIDTH,
} from '../../../../../src/layers/aurora/oval/data/ovalGrid.constants';
import { ovalBandTable } from '../../../../../src/layers/aurora/oval/utils/ovalBandTable';

const ROWS = OVAL_BAND_SECTORS + 1;
const KM_PER_DEGREE = 111.19;

/** A northern band at 66..70 N, likely everywhere except a 60-degree stretch where it is absent. */
function gappedOval(): Uint8Array {
  const oval = new Uint8Array(OVAL_GRID_WIDTH * OVAL_GRID_HEIGHT);
  for (let latitude = 66; latitude <= 70; latitude += 1) {
    for (let column = 0; column < OVAL_GRID_WIDTH; column += 1) {
      if (column >= 240 && column < 300) continue;
      oval[(90 - latitude) * OVAL_GRID_WIDTH + column] = 128;
    }
  }
  return oval;
}

describe('ovalBandTable', () => {
  const { table } = ovalBandTable(gappedOval());
  const northRows = Array.from({ length: ROWS }, (_, row) => table.subarray(row * 4, row * 4 + 4));

  it('lights the band where the forecast has it and leaves the gap dark', () => {
    const strengths = northRows.map((row) => row[2]!);
    expect(Math.max(...strengths)).toBeCloseTo(1, 2);
    expect(Math.min(...strengths)).toBe(0);
    // The gap is a sixth of the ring: clearly some rows, clearly not most.
    const dark = strengths.filter((strength) => strength === 0).length;
    expect(dark).toBeGreaterThan(4);
    expect(dark).toBeLessThan(ROWS / 3);
  });

  it('puts the ridge on the band, also across the gap, and closes the ring', () => {
    // The band sits 20 to 24 degrees from the pole; the gap pulls the chart's centre a little.
    for (const row of northRows) {
      expect(row[0]! / KM_PER_DEGREE).toBeGreaterThan(16);
      expect(row[0]! / KM_PER_DEGREE).toBeLessThan(28);
    }
    expect([...northRows[ROWS - 1]!]).toEqual([...northRows[0]!]);
  });

  it('lights nothing in a hemisphere with no band', () => {
    for (let row = ROWS; row < 2 * ROWS; row += 1) expect(table[row * 4 + 2]).toBe(0);
  });
});
