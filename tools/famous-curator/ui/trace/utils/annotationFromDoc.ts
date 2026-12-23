import type { GalaxyAnnotation } from '../../../../@types/galaxyStructure/GalaxyAnnotation';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';

export function annotationFromDoc(
  doc: TraceDoc,
  subject: TraceSubject,
  recipeDisc: DiscGeometry | null,
  width: number,
  height: number,
): GalaxyAnnotation | null {
  const { drawnDisc, ...work } = doc;
  const disc = drawnDisc ?? recipeDisc;
  if (!disc) return null;
  return {
    version: 3,
    id: subject.id,
    disc: {
      sourceWidth: width,
      sourceHeight: height,
      ...disc,
      ...(drawnDisc ? { drawn: true as const } : {}),
    },
    tracer: subject.trace?.tracer ?? null,
    ...work,
  };
}
