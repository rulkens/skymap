import { describe, expect, it } from 'vitest';
import { createFieldModelWorker } from '../../../../../src/layers/milkyWay/field/subsystems/createFieldModelWorker';
import { mergeFieldModelReply } from '../../../../../src/layers/milkyWay/field/model/utils/mergeFieldModelReply';
import { fieldMixtureInputOf } from '../../../../../src/layers/milkyWay/field/stages/utils/fieldMixtureInputOf';
import { milkyWayFieldHostTuningFor } from '../../../../../src/layers/milkyWay/field/host/utils/milkyWayFieldHostTuningFor';
import { transferablesOf } from '../../../../../src/services/taskPool/transferablesOf';
import type { GalaxyFieldMixtureInput } from '../../../../../src/layers/milkyWay/field/mixture/@types/GalaxyFieldMixtureInput';

const input = (): GalaxyFieldMixtureInput =>
  structuredClone(fieldMixtureInputOf(milkyWayFieldHostTuningFor()(true)));

/** Only the arms moved, the way a drag on `arms.widthScale` sends it: a fresh clone of the rest. */
const armsMoved = (): GalaxyFieldMixtureInput => {
  const next = input();
  return {
    ...next,
    fieldTuning: {
      ...next.fieldTuning,
      arms: { ...next.fieldTuning.arms, widthScale: next.fieldTuning.arms.widthScale * 1.2 },
    },
  };
};

const ALL = [
  'armForcing',
  'centralField',
  'digBudget',
  'dustBudget',
  'dustHeaderLanes',
  'fieldPack',
  'fluidEvents',
  'hiiPack',
];

describe('the field-model worker', () => {
  it('an unchanged tuning returns an empty delta', () => {
    const worker = createFieldModelWorker();
    const first = worker(input(), -1);
    expect(Object.keys(first.changed).sort()).toEqual(ALL);
    expect(worker(input(), first.seq).changed).toEqual({});
  });

  it('moving only fieldTuning.arms recomputes the arms-keyed nodes and no others', () => {
    const worker = createFieldModelWorker();
    const first = worker(input(), -1);
    const { changed } = worker(armsMoved(), first.seq);
    expect(Object.keys(changed)).toEqual(expect.arrayContaining(['centralField', 'fieldPack']));
    expect(changed).not.toHaveProperty('dustHeaderLanes');
    expect(changed).not.toHaveProperty('dustBudget');
  });

  it('a base mismatch returns every output', () => {
    const worker = createFieldModelWorker();
    const first = worker(input(), -1);
    worker(input(), first.seq);
    // The caller dropped that second reply, so its base is still the first's.
    expect(Object.keys(worker(input(), first.seq).changed).sort()).toEqual(ALL);
  });

  it('mergeFieldModelReply keeps the identity of unchanged outputs', () => {
    const worker = createFieldModelWorker();
    const first = worker(input(), -1);
    const held = mergeFieldModelReply(null, first);
    const next = mergeFieldModelReply(held, worker(armsMoved(), first.seq));
    expect(next.dustHeaderLanes).toBe(held.dustHeaderLanes);
    expect(next.centralField).not.toBe(held.centralField);
  });

  it('a fresh worker never accepts a base minted by a previous one', () => {
    const old = createFieldModelWorker()(input(), -1);
    const fresh = createFieldModelWorker();
    fresh(input(), -1);
    expect(Object.keys(fresh(input(), old.seq).changed).sort()).toEqual(ALL);
  });

  it('a reply the pool transfers leaves the worker its own cached outputs', () => {
    const worker = createFieldModelWorker();
    const first = worker(input(), -1);
    structuredClone(first, { transfer: transferablesOf(first as never) });
    expect(worker(input(), -1).changed.fieldPack?.packed.byteLength).toBeGreaterThan(0);
  });
});
