import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { GalaxyAnnotation } from '../../../../@types/galaxyStructure/GalaxyAnnotation';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import type { TraceStatus } from '../../../@types/trace/TraceStatus';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { annotationFromDoc } from '../utils/annotationFromDoc';
import { discForImage } from '../utils/discForImage';
import { docFromSubject } from '../utils/docFromSubject';
import { placeDisc } from '../utils/placeDisc';
import { statusOfDoc } from '../utils/statusOfDoc';
import { EMPTY_TRACE_STATE, traceReducer } from '../utils/traceReducer';

const NO_OUTLINES: readonly GalaxyOutline[] = [];

/** The open galaxy's editable document with its history, saved as the owner works. */
export function useTraceDocument(
  loaded: { subject: TraceSubject; images: TraceImages } | null,
  save: (id: string, annotation: GalaxyAnnotation | null) => void,
  setStatus: (id: string, status: TraceStatus) => void,
) {
  const [state, dispatch] = useReducer(traceReducer, EMPTY_TRACE_STATE);
  const [docOf, setDocOf] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded) return;
    dispatch({ type: 'load', doc: docFromSubject(loaded.subject, loaded.images.width) });
    setDocOf(loaded.subject.id);
  }, [loaded]);

  // The document belongs to the subject only once loaded into it.
  const ready = loaded && docOf === loaded.subject.id ? loaded : null;
  const doc = state.history.now;
  const recipeDisc = useMemo(() => {
    const photo = ready?.subject.photo;
    return photo?.disc ? discForImage(photo.disc, photo.authoredWidth, ready!.images.width) : null;
  }, [ready]);
  const traceCurves = useMemo(() => ready?.subject.trace?.arms ?? [], [ready]);
  // The document as it was before the stroke in hand: what need not follow a drag reads this.
  const settledRef = useRef(doc);
  if (state.stroke === null) settledRef.current = doc;
  const settled = settledRef.current;

  useEffect(() => {
    if (!ready || state.revision === 0) return;
    const { width, height } = ready.images;
    save(ready.subject.id, annotationFromDoc(doc, ready.subject, recipeDisc, width, height));
    setStatus(ready.subject.id, statusOfDoc(doc));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a save follows a revision; a load changes `doc` too and must not write
  }, [state.revision]);

  return {
    subject: ready?.subject ?? null,
    images: ready?.images ?? null,
    doc,
    settled,
    disc: doc.drawnDisc ?? recipeDisc,
    /** The recipe has no disk, so the disc is the owner's to draw and redraw. */
    drawable: ready !== null && ready.subject.photo.disc === null,
    traceCurves,
    /** The owner's word over the tracer's. */
    centre: doc.centre ?? ready?.subject.trace?.centre ?? NO_OUTLINES,
    /** The stroke in hand, if any: a drag or a slider being moved. */
    stroke: state.stroke,
    canUndo: state.history.past.length > 0,
    canRedo: state.history.future.length > 0,
    edit: (change: (d: TraceDoc) => TraceDoc, stroke?: string): void =>
      dispatch({ type: 'edit', edit: change, stroke }),
    moveDisc: (change: Partial<Pick<TraceDoc, 'drawnDisc' | 'alignment'>>, stroke: string): void =>
      dispatch({
        type: 'edit',
        edit: (d) => placeDisc(d, traceCurves, recipeDisc, change),
        stroke,
      }),
    endStroke: (): void => dispatch({ type: 'endStroke' }),
    undo: (): void => dispatch({ type: 'undo' }),
    redo: (): void => dispatch({ type: 'redo' }),
  };
}
