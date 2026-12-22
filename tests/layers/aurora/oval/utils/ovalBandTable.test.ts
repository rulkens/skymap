import { describe, expect, it } from 'vitest';

import {
  OVAL_BAND_SECTORS,
  OVAL_GRID_HEIGHT,
  OVAL_GRID_WIDTH,
} from '../../../../../src/layers/aurora/oval/data/ovalGrid.constants';
import { ovalBandTable } from '../../../../../src/layers/aurora/oval/utils/ovalBandTable';
import { ovalFrame } from '../../../../../src/layers/aurora/oval/utils/ovalFrame';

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

const DEG = Math.PI / 180;

const unit = (latitude: number, longitude: number): [number, number, number] => [
  Math.cos(latitude * DEG) * Math.cos(longitude * DEG),
  Math.cos(latitude * DEG) * Math.sin(longitude * DEG),
  Math.sin(latitude * DEG),
];
const dot = (a: readonly number[], b: readonly number[]): number =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/** The forecast's southern shape: a ring 20 degrees round a pole well off the geographic one,
 *  strongest on the side facing `bright`. */
const SOUTH_POLE = unit(-80, 107);
const BRIGHT = unit(-60, 107);

function southernOval(): Uint8Array {
  const oval = new Uint8Array(OVAL_GRID_WIDTH * OVAL_GRID_HEIGHT);
  for (let row = 0; row < OVAL_GRID_HEIGHT; row += 1) {
    for (let column = 0; column < OVAL_GRID_WIDTH; column += 1) {
      const cell = unit(90 - row, column - 180);
      if (Math.abs(Math.acos(Math.min(dot(cell, SOUTH_POLE), 1)) / DEG - 20) > 2) continue;
      oval[row * OVAL_GRID_WIDTH + column] = Math.acos(dot(cell, BRIGHT)) < 10 * DEG ? 128 : 40;
    }
  }
  return oval;
}

describe('ovalBandTable in the south', () => {
  const oval = southernOval();
  const frame = ovalFrame(oval, -1);
  const { table } = ovalBandTable(oval);
  const rowAt = (sector: number): Float32Array => {
    const at = (ROWS + sector) * 4;
    return table.subarray(at, at + 4);
  };

  it('charts the oval about its own pole, on a right-handed frame', () => {
    expect(dot(frame.centre, SOUTH_POLE)).toBeGreaterThan(Math.cos(2 * DEG));
    const [east, north] = [frame.east, frame.north];
    const out = [
      east[1] * north[2] - east[2] * north[1],
      east[2] * north[0] - east[0] * north[2],
      east[0] * north[1] - east[1] * north[0],
    ];
    expect(dot(out, frame.centre)).toBeCloseTo(1, 6);
    for (let sector = 0; sector < OVAL_BAND_SECTORS; sector += 1) {
      expect(rowAt(sector)[0]! / KM_PER_DEGREE).toBeCloseTo(20, -1);
      expect(rowAt(sector)[2]!).toBeGreaterThan(0.5);
    }
    for (let row = 0; row < ROWS; row += 1) expect(table[row * 4 + 2]).toBe(0);
  });

  // The march finds a point's row from `atan2(p . north, p . east)` (`bandAt` in the shader).
  it('files each side of the ring under the azimuth the march looks it up by', () => {
    const turn = Math.atan2(dot(BRIGHT, frame.north), dot(BRIGHT, frame.east)) / (2 * Math.PI);
    const bright = Math.round((turn + 1) * OVAL_BAND_SECTORS) % OVAL_BAND_SECTORS;
    const opposite = (bright + OVAL_BAND_SECTORS / 2) % OVAL_BAND_SECTORS;
    expect(rowAt(bright)[3]!).toBeGreaterThan(0.9);
    expect(rowAt(opposite)[3]!).toBeLessThan(0.3);
  });
});
