import { reduceNodes } from '../../../../src/layers/milkyWay/document/utils/arms/nodes/reduceNodes.ts';
import type { TraceSubject } from '../../@types/trace/TraceSubject';

/**
 * The subject with its tracer's dense curves as points of a smooth line. Done for the one galaxy
 * being opened: over all of them it takes seconds.
 */
export function reducedSubject(subject: TraceSubject): TraceSubject {
  const { trace } = subject;
  if (!trace) return subject;
  const arms = trace.arms.map((c) => ({ ...c, nodes: reduceNodes(c.nodes) }));
  return { ...subject, trace: { ...trace, arms } };
}
