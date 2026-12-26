import { fake } from '../../../../../helpers/fake';
import { describe, expect, it } from 'vitest';

import type { FieldStage } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldStage';
import type { FieldStageContext } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldStageContext';
import type { FieldStageLedger } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldStageLedger';
import { runFieldStages } from '../../../../../../src/layers/milkyWay/field/stages/utils/runFieldStages';

const submits: unknown[] = [];
const ctx = fake<FieldStageContext>({
  device: {
    createCommandEncoder: () => ({ finish: () => ({}) }),
    queue: { submit: (buffers) => void submits.push(buffers) },
  },
});
const ledger = (): FieldStageLedger => ({ keys: new Map(), tokens: new Map() });
const row = (patch: Partial<FieldStage> & Pick<FieldStage, 'name'>): FieldStage => ({
  phase: 'sync',
  after: [],
  key: () => [],
  run: () => {},
  ...patch,
});

describe('runFieldStages', () => {
  it('runs a row once per key move, not once per run', () => {
    let key = 1;
    let runs = 0;
    const stages = [row({ name: 'ismMap', key: () => [key], run: () => void runs++ })];
    const l = ledger();
    runFieldStages(stages, l, ctx, 'sync');
    runFieldStages(stages, l, ctx, 'sync');
    expect(runs).toBe(1);
    key = 2;
    runFieldStages(stages, l, ctx, 'sync');
    expect(runs).toBe(2);
  });

  it('skips a row of another phase', () => {
    let runs = 0;
    const stages = [row({ name: 'ismMap', phase: 'step', run: () => void runs++ })];
    runFieldStages(stages, ledger(), ctx, 'sync');
    expect(runs).toBe(0);
    runFieldStages(stages, ledger(), ctx, 'step');
    expect(runs).toBe(1);
  });

  it("leaves an unwanted row's key unrecorded, so it runs when a consumer appears", () => {
    let wanted = false;
    let runs = 0;
    const stages = [row({ name: 'ismMap', wanted: () => wanted, run: () => void runs++ })];
    const l = ledger();
    runFieldStages(stages, l, ctx, 'sync');
    expect(runs).toBe(0);
    wanted = true;
    runFieldStages(stages, l, ctx, 'sync');
    runFieldStages(stages, l, ctx, 'sync');
    expect(runs).toBe(1);
  });

  it('re-runs a row after its upstream runs, and not while the upstream is unmoved', () => {
    let upstreamKey = 1;
    let downstreamRuns = 0;
    const stages = [
      row({ name: 'ismMap', key: () => [upstreamKey] }),
      row({ name: 'scan:dust', after: ['ismMap'], run: () => void downstreamRuns++ }),
    ];
    const l = ledger();
    runFieldStages(stages, l, ctx, 'sync');
    runFieldStages(stages, l, ctx, 'sync');
    expect(downstreamRuns).toBe(1);
    upstreamKey = 2;
    runFieldStages(stages, l, ctx, 'sync');
    expect(downstreamRuns).toBe(2);
  });

  it('retries a throwing row, and leaves its downstream unmoved by the failed attempt', () => {
    let shouldThrow = true;
    let downstreamRuns = 0;
    const stages = [
      row({
        name: 'ismMap',
        key: () => [1],
        run: () => {
          if (shouldThrow) throw new Error('boom');
        },
      }),
      row({ name: 'scan:dust', after: ['ismMap'], run: () => void downstreamRuns++ }),
    ];
    const l = ledger();
    expect(() => runFieldStages(stages, l, ctx, 'sync')).toThrow('boom');
    expect(downstreamRuns).toBe(0);
    shouldThrow = false;
    runFieldStages(stages, l, ctx, 'sync');
    expect(downstreamRuns).toBe(1);
  });

  it("drops a 'pending' row's key, runs it again, and holds its downstream until it completes", () => {
    let done = false;
    let upstreamRuns = 0;
    let downstreamRuns = 0;
    const stages = [
      row({
        name: 'ismMap',
        run: () => {
          upstreamRuns++;
          return done ? undefined : 'pending';
        },
      }),
      row({ name: 'scan:dust', after: ['ismMap'], run: () => void downstreamRuns++ }),
    ];
    const l = ledger();
    runFieldStages(stages, l, ctx, 'sync');
    runFieldStages(stages, l, ctx, 'sync');
    expect(upstreamRuns).toBe(2);
    expect(l.keys.has('ismMap')).toBe(false);
    expect(downstreamRuns).toBe(0);
    done = true;
    runFieldStages(stages, l, ctx, 'sync');
    runFieldStages(stages, l, ctx, 'sync');
    expect(upstreamRuns).toBe(3);
    expect(downstreamRuns).toBe(1);
  });

  it('re-runs a completed row that goes pending again on a rebuild, and its downstream with it', () => {
    let upstreamKey = 1;
    let pending = false;
    let downstreamRuns = 0;
    const stages = [
      row({
        name: 'ismMap',
        key: () => [upstreamKey],
        run: () => (pending ? 'pending' : undefined),
      }),
      row({ name: 'scan:dust', after: ['ismMap'], run: () => void downstreamRuns++ }),
    ];
    const l = ledger();
    runFieldStages(stages, l, ctx, 'sync');
    upstreamKey = 2;
    pending = true;
    runFieldStages(stages, l, ctx, 'sync');
    expect(downstreamRuns).toBe(1);
    pending = false;
    runFieldStages(stages, l, ctx, 'sync');
    expect(downstreamRuns).toBe(2);
  });

  it('submits one encoder per row that runs, and merges what the rows rebuilt', () => {
    submits.length = 0;
    const grid = { rings: 1, az: 1, rMin: 0, rMax: 1 };
    const stages = [
      row({ name: 'ismMap', run: () => ({ ismMapGrid: grid }) }),
      row({ name: 'scan:dust' }),
    ];
    const rebuilt = runFieldStages(stages, ledger(), ctx, 'sync');
    expect(submits).toHaveLength(2);
    expect(rebuilt.ismMapGrid).toBe(grid);
  });
});
