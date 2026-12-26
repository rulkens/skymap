import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { discForImage } from './discForImage';
import { placeDisc } from './placeDisc';
import { sameDisc } from './sameDisc';

/** The saved work on a galaxy, or a blank one, on the disc the galaxy has now. */
export function docFromSubject(
  subject: TraceSubject,
  width: number,
  recipeDisc: DiscGeometry | null,
  traceCurves: readonly GalaxyArmCurve[],
): TraceDoc {
  const saved = subject.annotation;
  const savedDisc = saved ? discForImage(saved.disc, saved.disc.sourceWidth, width) : null;
  const doc: TraceDoc = {
    alignment: saved?.alignment ?? { rotationDeg: 0, scale: 1 },
    arms: saved?.arms,
    centre: saved?.centre,
    done: saved?.done,
    drawnDisc: saved?.disc.drawn ? savedDisc : null,
  };
  if (!savedDisc || doc.drawnDisc) return doc;
  // The recipe lost its disk: the work stands on the one it was saved with.
  if (!recipeDisc) return { ...doc, drawnDisc: savedDisc };
  if (sameDisc(savedDisc, recipeDisc)) return doc;
  // The recipe's disk moved: what was placed stays where it lies on the photo.
  const from = { ...doc, drawnDisc: savedDisc };
  return placeDisc(from, traceCurves, recipeDisc, { drawnDisc: null });
}
