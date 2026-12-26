import { describe, expect, it } from 'vitest';
import { dispatchCdfScan } from '../../../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchCdfScan';
import { ISM_MAP_CDF_ARM_ENVELOPE_ENTRY } from '../../../../../../../src/layers/milkyWay/field/placement/data/ismMapCdfArmEnvelopeEntry.constants';
import { ISM_MAP_CDF_UNIFORMS } from '../../../../../../../src/layers/milkyWay/field/placement/render/uniforms/ismMapCdfUniforms';
import { placementScan } from '../../../../../../../src/layers/milkyWay/field/placement/resident/utils/placementScan';
import { lastWrittenField } from '../../../../../../helpers/placement/lastWrittenField';
import { readyPlacement } from '../../../../../../helpers/placement/readyPlacement';

const BASE = {
  ismMapTexture: { createView: () => ({}) } as unknown as GPUTexture,
  grid: { rings: 4, az: 8, rMin: 0.5, rMax: 12.5 },
  ringMeansBuffer: {} as GPUBuffer,
};

describe('dispatchCdfScan', () => {
  it('writes the channel weights and ring cap of a channel scan, and no envelope', async () => {
    const { device, placement, pass } = await readyPlacement();
    dispatchCdfScan(pass, placement, {
      ...BASE,
      key: 'dust',
      weights: {
        kind: 'channel',
        channelWeights: { gas: 0.5, stars: 1, activity: 2, dust: 4 },
        ringCap: 3,
      },
    });
    const scan = placementScan(placement, 'dust');
    const read = (field: string) =>
      lastWrittenField(device.calls, scan.params, ISM_MAP_CDF_UNIFORMS, field);
    expect(read('channelWeights')).toEqual([0.5, 1, 2, 4]);
    expect(read('rings')).toBe(4);
    expect(read('az')).toBe(8);
    expect(read('rMax')).toBe(12.5);
    expect(read('cap')).toBe(3);
    expect(read('armBias')).toBe(0);
    expect(device.calls.writeBuffer.some((w) => w.buffer === scan.armEnvelope)).toBe(false);
  });

  it('writes an armBiased scan its bias, count and one envelope entry per (ring, arm)', async () => {
    const { device, placement, pass } = await readyPlacement();
    dispatchCdfScan(pass, placement, {
      ...BASE,
      key: 'dig',
      weights: {
        kind: 'armBiased',
        channelWeights: { gas: 0, stars: 0, activity: 1, dust: 0 },
        armBias: 0.5,
        armCount: 2,
        envelope: {
          ridgeAngle: new Float32Array([0, 1, 2, 3, 4, 5, 6, 7]),
          weight: new Float32Array([10, 11, 12, 13, 14, 15, 16, 17]),
          invSigma: new Float32Array([20, 21, 22, 23, 24, 25, 26, 27]),
        },
      },
    });
    const scan = placementScan(placement, 'dig');
    expect(lastWrittenField(device.calls, scan.params, ISM_MAP_CDF_UNIFORMS, 'armCount')).toBe(2);
    expect(lastWrittenField(device.calls, scan.params, ISM_MAP_CDF_UNIFORMS, 'cap')).toBe(0);
    const entry = (i: number, field: string) =>
      lastWrittenField(device.calls, scan.armEnvelope, ISM_MAP_CDF_ARM_ENVELOPE_ENTRY, field, i);
    expect([entry(5, 'ridgeAngle'), entry(5, 'weight'), entry(5, 'invSigma')]).toEqual([5, 15, 25]);
  });

  it('throws when the envelope is not rings * armCount long', async () => {
    const { placement, pass } = await readyPlacement();
    expect(() =>
      dispatchCdfScan(pass, placement, {
        ...BASE,
        key: 'dig',
        weights: {
          kind: 'armBiased',
          channelWeights: { gas: 0, stars: 0, activity: 1, dust: 0 },
          armBias: 1,
          armCount: 3,
          envelope: {
            ridgeAngle: new Float32Array(2),
            weight: new Float32Array(2),
            invSigma: new Float32Array(2),
          },
        },
      }),
    ).toThrow(/rings\*armCount/);
  });
});
