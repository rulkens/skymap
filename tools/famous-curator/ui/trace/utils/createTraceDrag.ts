import type { TraceDispatch } from '../../../@types/trace/TraceDispatch';
import type { TraceDragTarget } from '../../../@types/trace/TraceDragTarget';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import {
  dragged,
  nodeInserted,
  outlineReleased,
  strokeEnded,
  widthScrolled,
} from '../../state/document/documentSlice';
import { scrollEnded, selectionChanged } from '../../state/selection/selectionSlice';
import { createCursorStore } from './createCursorStore';

/** The pointer over either panel: where it is, and what it is dragging. */
export function createTraceDrag(dispatch: TraceDispatch) {
  const cursor = createCursorStore();
  let lastAt: TraceMark | null = null;
  let dragging: TraceDragTarget | null = null;
  // The newest pointer position not yet applied, and the frame that will apply it.
  let waiting: { at: TraceMark; frame: number } | null = null;

  const apply = (): void => {
    if (!waiting) return;
    const { at, frame } = waiting;
    cancelAnimationFrame(frame);
    waiting = null;
    cursor.set(at);
    if (dragging) dispatch(dragged({ target: dragging, at }));
  };

  return {
    cursor,
    cursorNow: (): TraceMark | null => lastAt,
    /** Any number of moves in a frame cost one update. */
    point: (at: TraceMark): void => {
      lastAt = at;
      waiting = { at, frame: waiting?.frame ?? requestAnimationFrame(apply) };
    },
    grab: (target: TraceDragTarget, e: React.PointerEvent): void => {
      e.stopPropagation();
      if (e.button !== 0) return;
      apply();
      dragging = target;
      dispatch(
        selectionChanged(
          target.type === 'ellipse'
            ? { ellipse: target.index, curve: null, node: null }
            : { node: target.node },
        ),
      );
    },
    /** Adds a point to a line and holds it; the drag that follows is the same undo step. */
    insert: (curve: number, at: number): void => {
      apply();
      dragging = { type: 'node', curve, node: Math.floor(at) + 1 };
      dispatch(nodeInserted({ curve, at }));
    },
    release: (): void => {
      apply();
      if (dragging?.type === 'ellipse') dispatch(outlineReleased(dragging.index));
      dragging = null;
      dispatch(strokeEnded());
    },
    /** One wheel step over a point; the steps up to `endScroll` are one undo step. */
    scrollWidth: (curve: number, node: number, factor: number): void => {
      apply();
      dispatch(widthScrolled({ curve, node, factor }));
    },
    endScroll: (): void => {
      dispatch(strokeEnded());
      dispatch(scrollEnded());
    },
  };
}
