/**
 * The parameter table feeds the panel, the link, the defaults and the store, so a bad row breaks
 * all four at once: ids and link keys must be unique, defaults must sit in their ranges, and every
 * link-addressable row must survive a write and a read of the link.
 */
import { describe, expect, it } from 'vitest';
import { EYE_PARAMS } from '../../../src/params/data/eyeParams.constant';
import { PARAM_SECTIONS } from '../../../src/params/data/paramSections.constant';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';
import { paramsSearch } from '../../../src/params/utils/paramsSearch';
import { parseParamsUrl } from '../../../src/params/utils/parseParamsUrl';

describe('EYE_PARAMS', () => {
  it('has unique ids and unique link keys', () => {
    const ids = EYE_PARAMS.map((param) => param.id);
    const keys = EYE_PARAMS.flatMap((param) => ('urlKey' in param ? [param.urlKey] : []));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps every default inside its range', () => {
    for (const param of EYE_PARAMS) {
      if (param.kind === 'choice') {
        expect(
          param.options.map((option) => option.value),
          param.id,
        ).toContain(param.default);
      }
      if (param.kind !== 'slider' && param.kind !== 'value') continue;
      expect(param.min, param.id).toBeLessThan(param.max);
      if (param.default !== null) {
        expect(param.default, param.id).toBeGreaterThanOrEqual(param.min);
        expect(param.default, param.id).toBeLessThanOrEqual(param.max);
      }
      if (param.kind === 'slider') expect(param.step, param.id).toBeGreaterThan(0);
    }
  });

  it('puts every shown row in a known section', () => {
    for (const param of EYE_PARAMS) {
      if ('section' in param) {
        expect(
          PARAM_SECTIONS.map(({ name }) => name),
          param.id,
        ).toContain(param.section);
      }
    }
  });

  it('writes nothing for the defaults', () => {
    expect(paramsSearch(defaultParamValues())).toBe('');
    expect(parseParamsUrl('')).toEqual(defaultParamValues());
  });

  it('round-trips every link-addressable row through the link', () => {
    for (const param of EYE_PARAMS) {
      if (!('urlKey' in param)) continue;
      const values = defaultParamValues();
      if (param.kind === 'toggle') values[param.id] = !param.default;
      else if (param.kind === 'choice') values[param.id] = param.options.at(-1)!.value;
      else if (param.kind === 'colour') values[param.id] = '#0A1B2C';
      else if (param.kind === 'slider' || param.kind === 'value') {
        // Two decimals, the link's precision, off the default and inside the range.
        const target = Math.round((param.min + 0.37 * (param.max - param.min)) * 100) / 100;
        values[param.id] = target;
      }
      expect(parseParamsUrl(paramsSearch(values)), param.id).toEqual(values);
    }
  });

  it('clamps an out-of-range link value and ignores an unreadable one', () => {
    const values = parseParamsUrl('pupil=99&yaw=abc&labels=2&env=nowhere');
    expect(values.pupilRadiusMm).toBe(4);
    expect(values.yawDeg).toBe(0);
    expect(values.labels).toBe(false);
    expect(values.environment).toBe('lebombo');
  });

  it('reads a colour in either case, writes it without the #, and leaves its default out', () => {
    const values = parseParamsUrl('mitochondriacol=0a1b2c&conecol=d76c33&densebodiescol=zz1234');
    expect(values.mitochondriaColour).toBe('#0A1B2C');
    expect(values.denseBodiesColour).toBe('#EE78A8');
    expect(paramsSearch(values)).toBe('mitochondriacol=0A1B2C');
  });
});
