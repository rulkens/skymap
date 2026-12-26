import type { TraceSession } from '../../../@types/trace/TraceSession';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { closestOnCurve } from '../../../../../src/utils/galaxy/structure/curves/nodes/closestOnCurve';
import { removeNode } from '../../../../../src/utils/galaxy/structure/curves/nodes/removeNode';
import { centreParts } from '../../../../../src/utils/galaxy/structure/centreParts';
import {
  curveDeleted,
  curveDrawn,
  curveKindCycled,
  curveSplit,
  curveWidened,
  nodeRemoved,
  outlineAdded,
  outlineRemoved,
  parentCleared,
  pointAdded,
  redone,
  undone,
} from '../../state/document/documentSlice';
import { selectCentre } from '../../state/document/selectCentre';
import { selectCurves } from '../../state/document/selectCurves';
import { selectDisc } from '../../state/document/selectDisc';
import { stepRequested } from '../../state/list/listSlice';
import { selectionChanged } from '../../state/selection/selectionSlice';
import { selectDrawing } from '../../state/view/selectDrawing';
import {
  discEditorClosed,
  discEditorOpened,
  hiddenToggled,
  settingsChanged,
  zoomWasReset,
} from '../../state/view/viewSlice';

const TOGGLES: Readonly<Record<string, keyof TraceViewSettings>> = {
  c: 'curves',
  b: 'bands',
  h: 'auto',
  u: 'ellipses',
  i: 'disc',
  d: 'dust',
  v: 'coverage',
  f: 'faceOn',
  e: 'polar',
};
// Zoom, wipe, seam and galaxy keys; with the layer toggles, what works while the drawing is hidden.
const UNEDITING = ['n', 'p', 'z', 'w', '[', ']'];
/** One key press of the trace view. Returns false for a key it does not use. */
export function runTraceKey(key: string, session: TraceSession): boolean {
  const { dispatch } = session;
  const state = session.getState();
  const { selection, view, subject } = state;
  const curves = selectCurves(state);
  const centre = selectCentre(state);
  const index = selection.curve;
  const curve = index === null ? undefined : curves[index];
  const select = (patch: Parameters<typeof selectionChanged>[0]): void =>
    void dispatch(selectionChanged(patch));
  const setView = (patch: Partial<TraceViewSettings>): void =>
    void dispatch(settingsChanged(patch));

  if (key === 'Undo' || key === 'Redo') {
    // With an arm being drawn, its points are the last thing done; there is none to redo.
    if (selection.draft) {
      if (key === 'Undo') select({ draft: selection.draft.slice(0, -1) });
    } else {
      // A drag in hand would go on to move whatever the step leaves under the same index.
      session.release();
      dispatch(key === 'Undo' ? undone() : redone());
    }
  } else if (key === 'Tab') {
    // A drag in hand ends before its handle goes.
    session.release();
    dispatch(hiddenToggled());
  } else if (view.hidden && !UNEDITING.includes(key) && !(key in TOGGLES)) return false;
  else if (key === 'n' || key === 'p') dispatch(stepRequested(key === 'n' ? 1 : -1));
  else if (key in TOGGLES) {
    const name = TOGGLES[key]!;
    setView({ [name]: !view.settings[name] });
  } else if (key === 'w') setView({ wipe: view.settings.wipe > 0 ? 0 : 0.5, dust: true });
  else if (key === '[' || key === ']')
    setView({ seamDeg: view.settings.seamDeg + (key === '[' ? -30 : 30) });
  else if (key === 'z') dispatch(zoomWasReset());
  else if (key === 'y') {
    // Only where the recipe has no disk, and one is drawn to go back to.
    if (subject.subject && !subject.subject.photo.disc && selectDisc(state)) {
      dispatch(selectDrawing(state) ? discEditorClosed() : discEditorOpened());
    }
  } else if (key === 'Escape') {
    select({ curve: null, node: null, ellipse: null, pending: null, draft: null });
  } else if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(key)) {
    if (curves.length === 0) return true;
    const by = key === 'j' || key === 'ArrowDown' ? 1 : -1;
    const from = index ?? (by > 0 ? -1 : 0);
    select({ curve: (from + by + curves.length) % curves.length, node: null, ellipse: null });
  } else if (key === 'a') select({ draft: [], curve: null, node: null, ellipse: null });
  else if (key === 'Enter') {
    const draft = selection.draft;
    if (draft && draft.length > 1) {
      dispatch(curveDrawn(draft));
      select({ draft: null, curve: curves.length });
    }
  } else if (key === 'Delete' || key === 'Backspace') {
    if (selection.draft) select({ draft: selection.draft.slice(0, -1) });
    else if (selection.ellipse !== null) {
      dispatch(outlineRemoved(selection.ellipse));
      select({ ellipse: null });
    } else if (selection.node !== null) {
      // A held point never falls through to deleting the arm.
      const node = selection.node;
      const rest = curve && removeNode(curve.nodes, node);
      if (rest) {
        dispatch(nodeRemoved({ curve: index!, node }));
        select({ node: Math.min(node, rest.length - 1) });
      }
    } else if (curve) {
      dispatch(curveDeleted(index!));
      select({ curve: null, node: null });
    }
  } else if (key === 'r') {
    const count = centre.length;
    if (count < 2) {
      // The second is the other kind.
      const size = centreParts(centre).bulge ? { a: 0.35, b: 0.1 } : { a: 0.2, b: 0.16 };
      dispatch(outlineAdded({ angle: 0, ...size }));
      select({ ellipse: count, curve: null, node: null });
    } else {
      const next = selection.ellipse === null ? 0 : (selection.ellipse + 1) % count;
      select({ ellipse: next, curve: null, node: null });
    }
    setView({ ellipses: true });
  } else if (!curve || index === null) return false;
  else if (key === 't') dispatch(curveKindCycled(index));
  else if (key === 'o') select({ pending: 'join' });
  else if (key === 'q') {
    if (curve.parent !== null) dispatch(parentCleared(index));
    else select({ pending: 'parent' });
  } else if (key === 's') {
    if (selection.node !== null) dispatch(curveSplit({ curve: index, node: selection.node }));
  } else if (key === 'l') {
    // A node on the crest where the cursor is closest, so a long segment can be bent.
    const at = session.cursor();
    if (!at) return true;
    const place = (n: { angle: number; radius: number }) =>
      [n.radius * Math.cos(n.angle), n.radius * Math.sin(n.angle)] as const;
    const hit = closestOnCurve(curve.nodes, place(at), place);
    if (hit) {
      dispatch(pointAdded({ curve: index, at: hit.at }));
      select({ node: Math.floor(hit.at) + 1 });
    }
  } else if (key === '-' || key === '=') {
    dispatch(curveWidened({ curve: index, factor: key === '-' ? 1 / 1.15 : 1.15 }));
  } else return false;
  return true;
}
