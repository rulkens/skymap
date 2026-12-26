import type { DetailRegionDraw } from '../../../../../@types/rendering/DetailRegionDraw';

/** The march pipeline variant: 0 no bound region, 1 a steady one, 2 one fading in or out. */
export function volumeRegionVariant(bound: DetailRegionDraw | null): 0 | 1 | 2 {
  return !bound ? 0 : bound.fade ? 2 : 1;
}
