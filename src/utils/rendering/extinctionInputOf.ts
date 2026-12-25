import type { ExtinctionInput } from '../../@types/rendering/ExtinctionInput';
import type { ExtinctionSettings } from '../../@types/settings/ExtinctionSettings';
import { extinctionKRgb } from './extinctionKRgb';

/**
 * The extinction a pass row hands its draw: null where the dust did not write a row for this view
 * (the draw then takes its plain pipeline). The same kRgb derivation as the Milky Way field's
 * extinction lane (`deriveDustHeaderLanes`).
 */
export function extinctionInputOf(
  row: GPUTextureView | null,
  { rv, redness }: ExtinctionSettings,
): ExtinctionInput | null {
  return row === null ? null : { row, kRgb: extinctionKRgb(rv, redness) };
}
