import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import { discForImage } from './discForImage';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';

/** The saved work on a galaxy, or a blank one. */
export function docFromSubject(subject: TraceSubject, width: number): TraceDoc {
  const saved = subject.annotation;
  return {
    alignment: saved?.alignment ?? { rotationDeg: 0, scale: 1 },
    arms: saved?.arms,
    centre: saved?.centre,
    done: saved?.done,
    drawnDisc: saved?.disc.drawn ? discForImage(saved.disc, saved.disc.sourceWidth, width) : null,
  };
}
