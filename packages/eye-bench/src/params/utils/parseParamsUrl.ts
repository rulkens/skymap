import type { ParamValues } from '../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../data/eyeParams.constant';
import { clampParamValue } from './clampParamValue';
import { defaultParamValues } from './defaultParamValues';
import { hexColourOf } from './hexColourOf';

/** The values a link's query fixes, each clamped to its row's range; a missing or unreadable key
 * keeps its default. A toggle reads `1` as on and `0` as off, a choice only one of its options, a
 * colour six hex digits. */
export function parseParamsUrl(search: string): ParamValues {
  const params = new URLSearchParams(search);
  const values = defaultParamValues();
  for (const param of EYE_PARAMS) {
    const raw = 'urlKey' in param ? params.get(param.urlKey) : null;
    if (raw === null || raw.trim() === '') continue;
    if (param.kind === 'toggle') {
      if (raw === '1' || raw === '0') values[param.id] = raw === '1';
    } else if (param.kind === 'choice') {
      if (param.options.some((option) => option.value === raw)) values[param.id] = raw;
    } else if (param.kind === 'slider' || param.kind === 'value') {
      const number = Number(raw);
      if (Number.isFinite(number)) values[param.id] = clampParamValue(param, number);
    } else if (param.kind === 'colour') {
      values[param.id] = hexColourOf(raw) ?? values[param.id];
    }
  }
  return values;
}
