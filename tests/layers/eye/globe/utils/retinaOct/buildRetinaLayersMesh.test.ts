/**
 * The OCT patch lands where the relief bake puts the pit (on the map fovea, nasal = eye +x, low
 * B-scan = eye +y) at true scale: a synthetic scan with a 217 um pit and one raised corner, whose
 * placement errors (axis flips, px vs row scale, depth sign) each move a checked vertex.
 */
import { describe, expect, it } from 'vitest';
import type { EyeRetinaOct } from '../../../../../../src/layers/eye/globe/@types/retinaOct/EyeRetinaOct';
import {
  RETINA_CENTRE_Z_MM,
  RETINA_POLE_Z_MM,
} from '../../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';
import { buildRetinaLayersMesh } from '../../../../../../src/layers/eye/globe/utils/retinaOct/buildRetinaLayersMesh';

const SIZE = 41;
const PIT = 20;
const UM_PER_PX = 3000 / 304;
const CODES_PER_ROW = 64;
const UM_PER_ROW = 3.125;
const BM_ROW = 400;
const SHARES = [0, 0.3, 0.45, 0.75, 0.93, 1];
// Five retinal bands and the choroid under BM, down to the volume's last row.
const OUTSIDE = SHARES.length;
const VOLUME_ROWS = 160;
const BM_FLAT_ROW = 120;

// ILM to BM in um: 217 at the pit, 300 from 10 px out, 350 at the nasal-superior corner.
const thicknessUm = (x: number, y: number): number =>
  x === SIZE - 1 && y === 0 ? 350 : 217 + 83 * Math.min(Math.hypot(x - PIT, y - PIT) / 10, 1) ** 2;

function syntheticScan() {
  const codes = new Uint16Array(SHARES.length * SIZE * SIZE);
  SHARES.forEach((share, k) => {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const row = BM_ROW - ((1 - share) * thicknessUm(x, y)) / UM_PER_ROW;
        codes[(k * SIZE + y) * SIZE + x] = Math.round(row * CODES_PER_ROW);
      }
    }
  });
  const oct = {
    umPerPx: UM_PER_PX,
    umPerRow: UM_PER_ROW,
    pitCentrePx: [PIT, PIT],
    layers: {
      width: SIZE,
      height: SIZE,
      names: ['ILM', 'IPL/INL', 'OPL', 'ONL/IS', 'OS/RPE', 'BM'],
      codesPerRow: CODES_PER_ROW,
    },
    volume: { dims: [SIZE, SIZE, VOLUME_ROWS], bmFlatRow: BM_FLAT_ROW },
  } as unknown as EyeRetinaOct;
  return buildRetinaLayersMesh({ oct, codes });
}

const { part, bands } = syntheticScan();
const vertices = Array.from({ length: part.positions.length / 3 }, (_, i) => ({
  p: [part.positions[3 * i]!, part.positions[3 * i + 1]!, part.positions[3 * i + 2]!],
  front: bands[3 * i]!,
  back: bands[3 * i + 1]!,
}));
const ilm = vertices.filter((v) => v.front === OUTSIDE && v.back === 0);
const bm = vertices.filter((v) => v.front === OUTSIDE - 2 && v.back === OUTSIDE - 1);
const floor = vertices.filter((v) => v.front === OUTSIDE - 1 && v.back === OUTSIDE);
const offAxis = (v: { p: number[] }) => Math.hypot(v.p[0]!, v.p[1]!);
const nearestAxis = <T extends { p: number[] }>(list: T[]) =>
  list.reduce((best, v) => (offAxis(v) < offAxis(best) ? v : best));

describe('buildRetinaLayersMesh', () => {
  it('puts the pit on the fovea with its ILM just above the smooth wall', () => {
    const pit = nearestAxis(ilm);
    expect(offAxis(pit)).toBeLessThan(1e-6);
    expect(pit.p[2]).toBeCloseTo(RETINA_POLE_Z_MM + 0.003, 4);
  });

  it('keeps the measured ILM to BM thickness at the pit', () => {
    expect(nearestAxis(ilm).p[2]! - nearestAxis(bm).p[2]!).toBeCloseTo(0.217, 3);
  });

  it('closes the choroid the volume holds under BM', () => {
    const choroidMm = ((VOLUME_ROWS - 1 - BM_FLAT_ROW) * UM_PER_ROW) / 1000;
    expect(nearestAxis(bm).p[2]! - nearestAxis(floor).p[2]!).toBeCloseTo(choroidMm, 4);
  });

  it('lays nasal on eye +x and low B-scan on eye +y', () => {
    const fromCentre = (v: { p: number[] }) =>
      Math.hypot(v.p[0]!, v.p[1]!, v.p[2]! - RETINA_CENTRE_Z_MM);
    const raised = ilm.reduce((best, v) => (fromCentre(v) < fromCentre(best) ? v : best));
    expect(raised.p[0]).toBeGreaterThan(0.15);
    expect(raised.p[1]).toBeGreaterThan(0.15);
  });

  it('spaces scan pixels at their lateral pitch', () => {
    const nasal = ilm
      .filter((v) => Math.abs(v.p[1]!) < 1e-6)
      .reduce((a, b) => (b.p[0]! > a.p[0]! ? b : a));
    expect(nasal.p[0]).toBeCloseTo(((SIZE - 1 - PIT) * UM_PER_PX) / 1000, 2);
  });
});
