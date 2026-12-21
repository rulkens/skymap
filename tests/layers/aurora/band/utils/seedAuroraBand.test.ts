import { describe, expect, it } from 'vitest';

import {
  BAND_CELL_KM,
  BAND_HEIGHT_CELLS,
  BAND_MAX_VORTICES,
  BAND_WIDTH_CELLS,
} from '../../../../../src/layers/aurora/band/data/auroraBand.constants';
import {
  BAND_BAKE_DEFAULTS,
  BAND_BAKE_RANGES,
} from '../../../../../src/layers/aurora/band/data/bandBakeParams.constants';
import { seedAuroraBand } from '../../../../../src/layers/aurora/band/utils/seedAuroraBand';
import { seedBandSplines } from '../../../../../src/layers/aurora/band/utils/seedBandSplines';

// Everything random in the band bake is drawn here; the GPU part after it is arithmetic.
describe('the band bake’s seed', () => {
  const first = seedAuroraBand(BAND_BAKE_DEFAULTS);

  it('is the same for the same parameters, so a tuned value can be copied back as a constant', () => {
    expect(seedAuroraBand({ ...BAND_BAKE_DEFAULTS })).toEqual(first);
  });

  it('changes with the seed', () => {
    const other = seedAuroraBand({ ...BAND_BAKE_DEFAULTS, seed: BAND_BAKE_DEFAULTS.seed + 1 });
    expect(other.points).not.toEqual(first.points);
    expect(other.vortices).not.toEqual(first.vortices);
  });

  it('drops lines from the end and leaves the kept ones as they were', () => {
    const fewer = seedAuroraBand({ ...BAND_BAKE_DEFAULTS, lines: 2 });
    expect(fewer.points.length).toBeLessThan(first.points.length);
    expect(fewer.points).toEqual(first.points.slice(0, fewer.points.length));
    expect(fewer.attributes).toEqual(first.attributes.slice(0, fewer.attributes.length));
  });

  it('keeps every line inside the band at the steepest slant the panel allows', () => {
    const steep = seedBandSplines(
      { ...BAND_BAKE_DEFAULTS, slant: 1.3 },
      BAND_WIDTH_CELLS,
      BAND_HEIGHT_CELLS,
      BAND_CELL_KM,
    );
    for (const { points } of steep) {
      for (let at = 1; at < points.length; at += 2) {
        expect(points[at]).toBeGreaterThan(0);
        expect(points[at]).toBeLessThan(BAND_HEIGHT_CELLS);
      }
    }
  });

  it('leaves the flow still, and so the lines unfolded, with no vortex speed', () => {
    const still = seedAuroraBand({ ...BAND_BAKE_DEFAULTS, vortexSpeed: 0 });
    expect(still.vortices.length).toBeGreaterThan(0);
    for (let at = 3; at < still.vortices.length; at += 4)
      expect(Math.abs(still.vortices[at]!)).toBe(0);
  });

  it('fits the vortices the shaders have room for at the smallest gap the panel allows', () => {
    const gap = BAND_BAKE_RANGES.find((range) => range.key === 'vortexSpacingKm')!;
    for (let seed = 20261200; seed < 20261300; seed += 1) {
      const crowded = seedAuroraBand({ ...BAND_BAKE_DEFAULTS, seed, vortexSpacingKm: gap.min });
      // At the cap a vortex may have been cut off, which would change the flow silently.
      expect(crowded.vortices.length / 4).toBeLessThan(BAND_MAX_VORTICES);
    }
  });

  // `vertexFootprint.wesl` merges segments in runs of four and reads a run's first link only.
  it('lays every line out in whole runs of four segments, then padding', () => {
    const links = first.attributes.filter((_, index) => index % 4 === 3);
    expect(links.length % 4).toBe(0);
    for (let run = 0; run < links.length; run += 4) {
      const [head, ...rest] = links.slice(run, run + 4);
      // A run is four segments of one line, or a line's last point and its padding.
      expect(head === 1 ? rest : [head, ...rest]).toEqual(head === 1 ? [1, 1, 1] : [0, -1, -1, -1]);
    }
  });

  it('fades each line’s brightness to nothing at both ends', () => {
    const brightness = first.attributes.filter((_, index) => index % 4 === 1);
    const links = first.attributes.filter((_, index) => index % 4 === 3);
    links.forEach((link, index) => {
      const lineStart = index === 0 || links[index - 1] === -1;
      if (lineStart || link === 0) expect(brightness[index]).toBe(0);
    });
    expect(brightness.some((value) => value > 0.5)).toBe(true);
  });

  it('keeps every curtain’s width between the two asked for, and uses the range', () => {
    const { widthMinKm, widthMaxKm } = BAND_BAKE_DEFAULTS;
    const widthsKm: number[] = [];
    for (let at = 0; at < first.attributes.length; at += 4) {
      if (first.attributes[at + 3] === 1) widthsKm.push(first.attributes[at + 2]! * BAND_CELL_KM);
    }
    // Float32 storage: a width at either end may round a hair past it.
    expect(Math.min(...widthsKm)).toBeGreaterThanOrEqual(widthMinKm - 1e-3);
    expect(Math.max(...widthsKm)).toBeLessThanOrEqual(widthMaxKm + 1e-3);
    expect(Math.max(...widthsKm) - Math.min(...widthsKm)).toBeGreaterThan(
      0.5 * (widthMaxKm - widthMinKm),
    );
  });

  it('leaves the lines where they were when only the widths change', () => {
    const wider = seedAuroraBand({ ...BAND_BAKE_DEFAULTS, widthMaxKm: 96, widthLengthKm: 120 });
    expect(wider.points).toEqual(first.points);
    expect(wider.vortices).toEqual(first.vortices);
  });
});
