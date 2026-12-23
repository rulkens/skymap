import type { GalaxyCurve } from '../../../src/@types/galaxy/GalaxyCurve';
import type { TraceEllipse } from './TraceEllipse';

/** A tracer's output file: `data/raw/galaxy-dust/<id>/derived/trace.json`. */
export type GalaxyTrace = {
  /** Names the tracer and its version; a hash of the file when the file carries none. */
  readonly tracer: string;
  readonly curves: readonly GalaxyCurve[];
  readonly bulge?: TraceEllipse;
  readonly bar?: TraceEllipse;
};
