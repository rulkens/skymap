import { fake } from '../../../helpers/fake';
import { describe, expect, it } from 'vitest';
import { satellitesSelectionRow } from '../../../../src/layers/satellites/selection/satellitesSelectionRow';
import { satelliteTransientId } from '../../../../src/layers/satellites/selection/present/satelliteTransientId';
import { createSatelliteSweeper } from '../../../../src/layers/satellites/sweep/load/createSatelliteSweeper';
import { composeTemeToWorld } from '../../../../src/layers/satellites/sweep/subsystems/composeTemeToWorld';
import { buildSatelliteCatalog } from '../../../../tools/satellites/buildSatelliteCatalog';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { unixMsToJulianDays } from '../../../../src/utils/time/unixMsToJulianDays';
import { SCENE_EARTH } from '../../../../src/data/bodies/sceneEarth';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import { unpackPick } from '../../../../src/data/selectionEncoding';
import type { SatellitesRuntime } from '../../../../src/layers/satellites/@types/SatellitesRuntime';
import { ISS, GOES_18 } from '../fixtures/celestrakRecords';
import { relErr } from '../../../support/relErr';
import type { SatelliteSelectionRow } from '../../../../src/layers/satellites/selection/@types/SatelliteSelectionRow';

const { catalog } = buildSatelliteCatalog(
  [{ group: { group: 'active', class: 'active' }, records: [GOES_18, ISS] }],
  0,
);
// Not a catalog value: the row must pack the code its runtime holds.
const PICK_CODE = 37;
const runtime = {
  propagator: { catalog: () => catalog },
  pickCode: PICK_CODE,
} as unknown as SatellitesRuntime;
const row = satellitesSelectionRow(runtime);
const AT_MS = Date.parse('2026-10-28T12:00:00Z');
const AT = unixMsToJulianDays(AT_MS);
const ISS_REF = { type: 'satellite', noradId: 25544 } as const;

describe('satellitesSelectionRow', () => {
  it('round-trips a focus id and claims nothing else', () => {
    expect(row.focusId!.decode('satellite-25544')).toEqual({ kind: 'hit', ref: ISS_REF });
    expect(row.focusId!.encode(ISS_REF)).toBe('satellite-25544');
    expect(row.focusId!.decode('satellite-')).toEqual({ kind: 'absent' });
    expect(row.focusId!.decode('satellite-1')).toEqual({ kind: 'absent' });
    expect(row.focusId!.claims('body-earth')).toBe(false);
  });

  it('a focus id is pending until a catalog has landed', () => {
    const cold = satellitesSelectionRow(
      fake<SatellitesRuntime>({
        ...runtime,
        propagator: { catalog: () => null },
      }),
    );
    expect(cold.focusId!.decode('satellite-25544')).toEqual({ kind: 'pending' });
  });

  it('encodes a pick word that resolves back to the same satellite', () => {
    const word = row.encodePick(ISS_REF)!;
    const pick = unpackPick(word)!;
    expect(pick.sourceCode).toBe(PICK_CODE);
    expect(row.resolvePick(pick)).toEqual(ISS_REF);
  });

  it('puts the ISS about 400 km up, posed from the id the camera follows', () => {
    const extracted = row.extractRow(ISS_REF, AT) as SatelliteSelectionRow;
    expect(extracted.label).toBe('ISS (ZARYA)');
    expect(extracted.altitudeKm).toBeGreaterThan(380);
    expect(extracted.altitudeKm).toBeLessThan(440);
    expect(extracted.periodMin).toBeCloseTo(92.96, 1);
    expect(extracted.driver.poseId).toBe(satelliteTransientId(25544));
    expect(extracted.driver.followsSimClock).toBe(true);
    expect(extracted.driver.placedEachFrame).toBe(true);
  });

  it('follows the same point the dot is drawn at, to under a metre', () => {
    const extracted = row.extractRow(ISS_REF, AT) as SatelliteSelectionRow;
    const k = catalog.noradId.indexOf(25544);
    const { posKm } = createSatelliteSweeper(catalog).sweep(AT_MS);
    const earth = deriveBodyStates(AT).get(SCENE_EARTH.id)!;
    const m = composeTemeToWorld(earth.orientation, AT);
    const [x, y, z] = [posKm[3 * k]!, posKm[3 * k + 1]!, posKm[3 * k + 2]!];
    const dot = [0, 1, 2].map(
      (i) =>
        earth.positionMpc[i]! + (m[i]! * x + m[3 + i]! * y + m[6 + i]! * z) * SCALE_UNITS.KM_TO_MPC,
    );
    const gapM =
      (Math.hypot(...[0, 1, 2].map((i) => dot[i]! - extracted.positionMpc[i]!)) /
        SCALE_UNITS.KM_TO_MPC) *
      1000;
    expect(gapM).toBeLessThan(1);
  });

  it('has no row before the catalog has loaded', () => {
    const none = satellitesSelectionRow(
      fake<SatellitesRuntime>({
        propagator: { catalog: () => null },
        pickCode: PICK_CODE,
      }),
    );
    expect(none.extractRow(ISS_REF, AT)).toBeNull();
  });

  it('places the ISS at its footprint radius, in Mpc', () => {
    const extracted = row.extractRow(ISS_REF, AT) as SatelliteSelectionRow;
    expect(relErr(extracted.radiusMpc, 1.6203896447221824e-18)).toBeLessThan(1e-12);
  });
});
