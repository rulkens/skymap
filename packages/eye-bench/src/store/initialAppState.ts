import type { RootState } from '../../@types/store/RootState';
import { parseParamsUrl } from '../params/utils/parseParamsUrl';

/** The store's seed: every table row at the link's value, or its default. */
export function initialAppState(search: string): Partial<RootState> {
  return { params: { values: parseParamsUrl(search) } };
}
