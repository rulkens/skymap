/**
 * The OCT patch lands where the relief bake puts the pit (on the map fovea, nasal = eye +x, low
 * B-scan = eye +y) at true scale, as a disc seated in the wall: a synthetic scan with a 217 um pit
 * rising to 300 um and one raised spot, whose placement errors (axis flips, px vs row scale, depth
 * sign, a proud or sunken rim) each move a checked vertex.
 */
import { describe, expect, it } from 'vitest';
import type { EyeRetinaOct } from '../../../../../../src/layers/eye/globe/@types/retinaOct/EyeRetinaOct';
import { EYE_FOVEA_PIT } from '../../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import {
  RETINA_CENTRE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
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
const RADIUS_MM = 0.18;
const BLEND_MM = 0.04;
const TUCK_MM = 0.001;
const RAMP_PX = 10;
const SPOT = [PIT + 7, PIT - 7] as const;

// ILM to BM in um: 217 at the pit, 300 from RAMP_PX out, plus a 50 um spot nasal and superior.
const thicknessUm = (x: number, y: number): number =>
  217 +
  83 * Math.min(Math.hypot(x - PIT, y - PIT) / RAMP_PX, 1) ** 2 +
  50 * Math.exp(-((x - SPOT[0]) ** 2 + (y - SPOT[1]) ** 2) / 4);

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
  return buildRetinaLayersMesh({ oct, codes }, RADIUS_MM, BLEND_MM, TUCK_MM);
}

const { part, bands, bmBelowWallMm } = syntheticScan();
const vertices = Array.from({ length: part.positions.length / 3 }, (_, i) => ({
  p: [part.positions[3 * i]!, part.positions[3 * i + 1]!, part.positions[3 * i + 2]!],
  front: bands[3 * i]!,
  back: bands[3 * i + 1]!,
  wall: bands[3 * i + 2]!,
}));
const surface = vertices.filter((v) => v.wall === 0);
const ilm = surface.filter((v) => v.front === OUTSIDE && v.back === 0);
const bm = surface.filter((v) => v.front === OUTSIDE - 2 && v.back === OUTSIDE - 1);
const floor = surface.filter((v) => v.front === OUTSIDE - 1 && v.back === OUTSIDE);
const offAxis = (v: { p: number[] }) => Math.hypot(v.p[0]!, v.p[1]!);
const nearestAxis = <T extends { p: number[] }>(list: T[]) =>
  list.reduce((best, v) => (offAxis(v) < offAxis(best) ? v : best));
// Height above the smooth ellipsoid along the ray from its centre: within 0.1 um of the normal's here.
const aboveWallMm = ({ p }: { p: number[] }) => {
  const dz = p[2]! - RETINA_CENTRE_Z_MM;
  const psi = Math.atan2(Math.hypot(p[0]!, p[1]!), -dz);
  const wall =
    1 / Math.hypot(Math.sin(psi) / RETINA_SEMI_AXIS_EQ_MM, Math.cos(psi) / RETINA_SEMI_AXIS_Z_MM);
  return wall - Math.hypot(p[0]!, p[1]!, dz);
};
const rimMm = Math.max(...ilm.map(offAxis));

describe('buildRetinaLayersMesh', () => {
  it('is a disc of the given radius round the axis', () => {
    expect(rimMm).toBeCloseTo(RADIUS_MM, 3);
  });

  it('tucks the ILM just under the smooth wall at the rim, no step', () => {
    const rim = ilm.filter((v) => offAxis(v) > rimMm - 1e-4);
    expect(rim.length).toBeGreaterThan(100);
    for (const v of rim) expect(aboveWallMm(v)).toBeCloseTo(-TUCK_MM, 4);
  });

  it("lays BM the rim's mean thickness under the wall, the pit on the fovea", () => {
    expect(bmBelowWallMm).toBeCloseTo(0.3, 3);
    const pit = nearestAxis(ilm);
    expect(offAxis(pit)).toBeLessThan(1e-6);
    expect(pit.p[2]).toBeCloseTo(EYE_FOVEA_PIT.pointMm[2] - (0.3 - 0.217), 4);
  });

  it('keeps the measured ILM to BM thickness at the pit', () => {
    expect(nearestAxis(ilm).p[2]! - nearestAxis(bm).p[2]!).toBeCloseTo(0.217, 3);
  });

  it('closes the choroid the volume holds under BM', () => {
    const choroidMm = ((VOLUME_ROWS - 1 - BM_FLAT_ROW) * UM_PER_ROW) / 1000;
    expect(nearestAxis(bm).p[2]! - nearestAxis(floor).p[2]!).toBeCloseTo(choroidMm, 4);
  });

  it('lays nasal on eye +x and low B-scan on eye +y', () => {
    const raised = ilm.reduce((best, v) => (aboveWallMm(v) > aboveWallMm(best) ? v : best));
    expect(raised.p[0]).toBeGreaterThan(0.04);
    expect(raised.p[1]).toBeGreaterThan(0.04);
  });

  it('spaces scan pixels at their lateral pitch', () => {
    const at = (list: typeof ilm) =>
      list
        .filter((v) => Math.abs(v.p[1]!) < 1e-6 && v.p[0]! > 0)
        .reduce((a, b) => (Math.abs(b.p[0]! - 0.05) < Math.abs(a.p[0]! - 0.05) ? b : a));
    const ilmAt = at(ilm);
    const bmAt = at(bm);
    const px = (Math.hypot(ilmAt.p[0]!, ilmAt.p[1]!) * 1000) / UM_PER_PX;
    const expected = 217 + 83 * (px / RAMP_PX) ** 2;
    expect((aboveWallMm(ilmAt) - aboveWallMm(bmAt)) * 1000).toBeCloseTo(expected, 0);
  });
});
