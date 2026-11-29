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
    } else if (param.kind === 'colour') {
      // Held as `#RRGGBB`; the `#` would start the link's fragment.
      if (value !== param.default) pairs.push(`${param.urlKey}=${String(value).slice(1)}`);
    } else if ((param.kind === 'slider' || param.kind === 'value') && typeof value === 'number') {
      // Compared as written: a value off its default by less than the link's precision (the
      // 1e-15 a refold leaves on a target or a roll) is the default.
      const decimals = Math.max(param.decimals, 2);
      const written = Number(value.toFixed(decimals));
      // As the shortest number that reads back the same, no trailing zeros: `range=0.00002`.
      if (written !== Number(param.default.toFixed(decimals))) {
        pairs.push(`${param.urlKey}=${written}`);
      }
    }
  }
  return pairs.join('&');
}
