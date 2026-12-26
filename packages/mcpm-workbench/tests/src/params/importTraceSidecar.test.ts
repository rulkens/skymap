/**
 * importParams on a `polyphy-trace` sidecar — the one conversion into the params
 * file's in-memory value. The fixtures are a real sidecar and the params file the
 * same run saved, so a drift in either serializer or in the centre/origin
 * arithmetic fails against ground truth; the rotated case goes through the REAL
 * emitTraceSidecar.
 */
import { describe, expect, it } from 'vitest';
import type { AgentWeights } from '../../../@types/catalog/AgentWeights';
import type { GridBox } from '../../../@types/grid/GridBox';
import type { McpmParams } from '../../../@types/sim/McpmParams';
import { emitTraceSidecar } from '../../../src/export/emitTraceSidecar';
import { importParams } from '../../../src/params/importParams';

const PARAMS: McpmParams = {
  senseSpreadDeg: 20,
  senseDistanceMpc: 4.6,
  turnAngleDeg: 10,
  moveDistanceMpc: 0.1,
  depositValue: 0,
  persistence: 0.8,
  sharpness: 2.5,
  normalizationFactor: 1,
};

const SIDECAR = {
  format: 'polyphy-trace',
  version: 1,
  dims: [624, 640, 632],
  origin_mpc: [-222.5420150756836, -234.93067169189453, -251.3658447265625],
  voxel_size_mpc: [0.75, 0.75, 0.75],
  rotation: [0, 0, 0, 1],
  voxel_order: 'c-order',
  frame: 'equatorial-cartesian',
  value_units: 'mcpm-trace-density',
  provenance: {
    producer: 'mcpm-workbench',
    produced_at: '2026-12-03T14:33:37+0100',
    catalog: { sources: ['2mrs'], tier: 'large', n_points: 34974, nan_mass_filled: 0 },
    params: PARAMS,
    n_agents: 1_000_000,
    steps: 943,
    seed: 1,
  },
};

const PARAMS_FILE = {
  format: 'mcpm-workbench-params',
  version: 1,
  params: PARAMS,
  agentCount: 4_000_000,
  initMode: 'aroundData',
  gridBox: {
    centerMpc: [11.457984924316406, 5.069328308105469, -14.3658447265625],
    sizeMpc: [468, 480, 474],
    dims: [624, 640, 632],
    voxelSizeMpc: 0.75,
    rotation: [0, 0, 0, 1],
  },
  sources: ['2mrs'],
};

const load = (sidecar: unknown) => importParams(JSON.stringify(sidecar));
const withProvenance = (patch: Record<string, unknown>) => ({
  ...SIDECAR,
  provenance: { ...SIDECAR.provenance, ...patch },
});

describe('importParams on a trace sidecar', () => {
  it('reproduces the grid box, params and sources of the params file the same run saved', () => {
    const fromSidecar = load(SIDECAR);
    const fromParams = importParams(JSON.stringify(PARAMS_FILE));

    expect(fromSidecar.params).toEqual(fromParams.params);
    expect(fromSidecar.sources).toEqual(fromParams.sources);
    expect(fromSidecar.gridBox.sizeMpc).toEqual(fromParams.gridBox.sizeMpc);
    expect(fromSidecar.gridBox.dims).toEqual(fromParams.gridBox.dims);
    expect(fromSidecar.gridBox.voxelSizeMpc).toBe(fromParams.gridBox.voxelSizeMpc);
    expect(fromSidecar.gridBox.rotation).toEqual(fromParams.gridBox.rotation);
    fromSidecar.gridBox.centerMpc.forEach((c, i) =>
      expect(c).toBeCloseTo(fromParams.gridBox.centerMpc[i]!, 9),
    );
  });

  it('takes the agent count from n_agents and the seed from the sidecar', () => {
    const imported = load(SIDECAR);
    expect(imported.agentCount).toBe(1_000_000);
    expect(imported.seed).toBe(1);
  });

  it('leaves the init mode alone when the sidecar predates init_mode, restores it when present', () => {
    expect(load(SIDECAR).initMode).toBeUndefined();
    expect(load(withProvenance({ init_mode: 'uniform' })).initMode).toBe('uniform');
    expect(() => load(withProvenance({ init_mode: 'spiral' }))).toThrow(/initMode/);
  });

  it('restores the tier a sidecar records, leaves it alone when absent, refuses an unknown one', () => {
    expect(load(SIDECAR).tier).toBe('large');
    const { tier: _t, ...catalogNoTier } = SIDECAR.provenance.catalog;
    expect(load(withProvenance({ catalog: catalogNoTier })).tier).toBeUndefined();
    expect(() => load(withProvenance({ catalog: { ...catalogNoTier, tier: 'huge' } }))).toThrow(
      '"tier" must be one of small, medium, large.',
    );
  });

  it('a params file never sets the tier, even if one is written into it', () => {
    expect(importParams(JSON.stringify({ ...PARAMS_FILE, tier: 'small' })).tier).toBeUndefined();
  });

  it('round trips a rotated box written by emitTraceSidecar', () => {
    const box: GridBox = {
      centerMpc: [-356, -600, -364],
      sizeMpc: [712, 1200, 728],
      dims: [712, 1200, 728],
      voxelSizeMpc: 1,
      rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
    };
    const text = emitTraceSidecar({
      box,
      points: {
        positions: new Float32Array(0),
        weight: new Float32Array(0),
        count: 1,
        sources: ['sdss'],
      },
      weights: { weights: new Float32Array(0), nanCount: 0 } satisfies AgentWeights,
      tier: 'large',
      params: PARAMS,
      agentCount: 2_000_000,
      steps: 10,
      seed: 7,
      initMode: 'uniform',
      producedAt: new Date(),
      userFile: null,
    });

    const imported = importParams(text);

    expect(imported.gridBox).toEqual(box);
    expect(imported.initMode).toBe('uniform');
    expect(imported.sources).toEqual(['sdss']);
  });

  it('refuses a sidecar from another producer', () => {
    const polyphorm = { ...SIDECAR, provenance: { producer: 'polyphorm' } };
    expect(() => load(polyphorm)).toThrow(
      'Not a workbench trace: its producer is "polyphorm", so it carries no run parameters.',
    );
  });

  it('refuses a sidecar with no provenance, or without a field the run needs', () => {
    const { provenance: _omit, ...bare } = SIDECAR;
    expect(() => load(bare)).toThrow('The trace sidecar has no "provenance" object.');
    const { n_agents: _n, ...noAgents } = SIDECAR.provenance;
    expect(() => load({ ...SIDECAR, provenance: noAgents })).toThrow(/n_agents/);
    const { params: _p, ...noParams } = SIDECAR.provenance;
    expect(() => load({ ...SIDECAR, provenance: noParams })).toThrow(/provenance.params/);
    const { origin_mpc: _o, ...noOrigin } = SIDECAR;
    expect(() => load(noOrigin)).toThrow(/origin_mpc/);
  });

  it('refuses non-cubic voxels', () => {
    expect(() => load({ ...SIDECAR, voxel_size_mpc: [0.75, 0.75, 1.5] })).toThrow(/not cubic/);
  });
});
