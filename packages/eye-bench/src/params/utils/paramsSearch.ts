import type { ParamValues } from '../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../data/eyeParams.constant';

/** The query that reopens the bench at `values`: every link key whose value left its default, to
 * at least two decimals (the rest pupil, 2.01 mm, is finer than its pill shows), so a link
 * reproduces the view it was written from. */
export function paramsSearch(values: ParamValues): string {
  const pairs: string[] = [];
  for (const param of EYE_PARAMS) {
    if (!('urlKey' in param)) continue;
    const value = values[param.id];
    if (param.kind === 'toggle') {
      if (value !== param.default) pairs.push(`${param.urlKey}=${value === true ? 1 : 0}`);
    } else if (param.kind === 'choice') {
      if (value !== param.default) {
        pairs.push(`${param.urlKey}=${encodeURIComponent(String(value))}`);
      }
    } else if ((param.kind === 'slider' || param.kind === 'value') && typeof value === 'number') {
      if (value !== param.default) {
        pairs.push(`${param.urlKey}=${value.toFixed(Math.max(param.decimals, 2))}`);
      }
    }
  }
  return pairs.join('&');
}
