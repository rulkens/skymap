import { normaliseOutline } from '../../../../src/layers/milkyWay/document/utils/normaliseOutline.ts';
import { nameCurves } from '../../../../src/layers/milkyWay/document/utils/arms/nameCurves.ts';
import type { GalaxyTrace } from '../../../@types/galaxyStructure/GalaxyTrace';
import type { TraceEllipse } from '../../../@types/galaxyStructure/TraceEllipse';
import type { TraceSubjectTrace } from '../../@types/trace/TraceSubjectTrace';

/** An outline lies about the galaxy's centre; the tracer's own centre is dropped. */
const outline = ({ a, b, angle }: TraceEllipse) => normaliseOutline({ a, b, angle });

export function subjectTrace({ tracer, curves, bar, bulge }: GalaxyTrace): TraceSubjectTrace {
  const centre = [bulge, bar].filter((e) => e !== undefined).map(outline);
  return { tracer, arms: nameCurves(curves), ...(centre.length ? { centre } : {}) };
}
