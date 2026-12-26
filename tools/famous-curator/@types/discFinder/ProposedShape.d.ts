import type { TraceEllipse } from '../../../@types/galaxyStructure/TraceEllipse';

/** A found shape not yet accepted, in the disc plane of the view that draws it. */
export type ProposedShape = {
  readonly which: 'disc' | 'bar';
  readonly ellipse: TraceEllipse;
};
