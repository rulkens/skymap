import { describe, it, expect } from 'vitest';
import { writeUniforms } from '../../../../../../src/utils/gpu/writeUniforms';
import { SCATTERING_PARAMS_LAYOUT } from '../../../../../../src/layers/body/atmosphere/data/atmosphereStructLayouts';
import { ATMOSPHERE_PARAMS } from '../../../../../../src/layers/body/atmosphere/data/atmosphereParams';
import { scatteringParamsValues } from '../../../../../../src/layers/body/atmosphere/utils/bundle/scatteringParamsValues';

describe('scatteringParamsValues', () => {
  it('pads to four slots, tags kinds as u32 and keeps a tent scale height finite', () => {
    const mars = ATMOSPHERE_PARAMS.mars!;
    const values = scatteringParamsValues(mars);
    expect(values.constituentCount).toBe(mars.constituents.length);
    expect(values.constituents).toHaveLength(4);

    const out = new Float32Array(SCATTERING_PARAMS_LAYOUT.size / 4);
    writeUniforms(SCATTERING_PARAMS_LAYOUT, out, values);
    expect(new Uint32Array(out.buffer)[5]).toBe(mars.constituents.length);
    expect([...out].every(Number.isFinite)).toBe(true);
    for (const c of values.constituents.slice(0, mars.constituents.length)) {
      expect(c.scaleHeightKm).toBeGreaterThan(0);
    }
  });

  it('refuses more constituents than the shader has slots', () => {
    const base = ATMOSPHERE_PARAMS.earth!;
    const c = base.constituents[0]!;
    expect(() => scatteringParamsValues({ ...base, constituents: Array(5).fill(c) })).toThrow(
      /MAX_CONSTITUENTS/,
    );
  });
});
