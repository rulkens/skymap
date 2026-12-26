import type { DiscGeometry } from '../../../../@types/trace/DiscGeometry';
import type { TraceDoc } from '../../../../@types/trace/TraceDoc';
import type { TraceDocBase } from '../../../../@types/trace/TraceDocBase';
import { placeDisc } from '../../../trace/utils/placeDisc';

export function withDrawnDisc(
  doc: TraceDoc,
  drawnDisc: DiscGeometry,
  base: TraceDocBase,
): TraceDoc {
  return placeDisc(doc, base.traceCurves, base.recipeDisc, { drawnDisc });
}
