import { createSlice, original, type Draft, type PayloadAction } from '@reduxjs/toolkit';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import { centreParts } from '../../../../../src/utils/galaxy/structure/centreParts';
import { newCurveId } from '../../../../../src/utils/galaxy/structure/curves/newCurveId';
import { insertNode } from '../../../../../src/utils/galaxy/structure/curves/nodes/insertNode';
import { removeNode } from '../../../../../src/utils/galaxy/structure/curves/nodes/removeNode';
import { setNodeWidth } from '../../../../../src/utils/galaxy/structure/curves/nodes/setNodeWidth';
import { joinCurves } from '../../../../../src/utils/galaxy/structure/curves/joinCurves';
import { removeCurve } from '../../../../../src/utils/galaxy/structure/curves/removeCurve';
import { splitCurve } from '../../../../../src/utils/galaxy/structure/curves/splitCurve';
import { normaliseOutline } from '../../../../../src/utils/galaxy/structure/normaliseOutline';
import { pushHistory } from '../../../../../src/utils/history/pushHistory';
import { redoHistory } from '../../../../../src/utils/history/redoHistory';
import { startHistory } from '../../../../../src/utils/history/startHistory';
import { undoHistory } from '../../../../../src/utils/history/undoHistory';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceDocBase } from '../../../@types/trace/TraceDocBase';
import type { TraceDragTarget } from '../../../@types/trace/TraceDragTarget';
import type { TraceState } from '../../../@types/trace/TraceState';
import { applyDrag } from '../../trace/utils/applyDrag';
import { curveFromPoints } from '../../trace/utils/curveFromPoints';
import { meanWidth } from '../../trace/utils/meanWidth';
import { placeDisc } from '../../trace/utils/placeDisc';
import { galaxyLoaded, subjectCleared } from '../subject/subjectSlice';

const KINDS = ['arm', 'spur', 'filament'] as const;

export const EMPTY_TRACE_STATE: TraceState = {
  history: startHistory<TraceDoc>({ alignment: { rotationDeg: 0, scale: 1 }, drawnDisc: null }),
  stroke: null,
  revision: 0,
  base: { traceCurves: [], tracedCentre: [], recipeDisc: null },
};

/**
 * One change to the open document. The curve helpers are pure and share what they keep, so they
 * get the plain state under Immer's draft. A change of nothing is no undo step and no save.
 */
function editing<P>(
  change: (doc: TraceDoc, payload: P, base: TraceDocBase) => TraceDoc,
  stroke?: string,
) {
  return (draft: Draft<TraceState>, action: PayloadAction<P>): TraceState | void => {
    const state = original(draft)!;
    const { history, revision, base } = state;
    const doc = change(history.now, action.payload, base);
    if (doc === history.now) return;
    return {
      base,
      // An edit outside a stroke is its own undo step: no other shares its name.
      history: pushHistory(history, doc, stroke ?? `#${revision}`),
      stroke: stroke ?? null,
      revision: revision + 1,
    };
  };
}

/** A change to the curves, the traced ones serving while none is corrected. */
function editingCurves<P>(
  change: (all: readonly GalaxyArmCurve[], payload: P) => readonly GalaxyArmCurve[],
  stroke?: string,
) {
  return editing<P>((doc, payload, base) => {
    const all = doc.arms ?? base.traceCurves;
    const next = change(all, payload);
    return next === all ? doc : { ...doc, arms: next };
  }, stroke);
}

function withCurve(
  all: readonly GalaxyArmCurve[],
  index: number,
  change: (curve: GalaxyArmCurve) => GalaxyArmCurve,
): readonly GalaxyArmCurve[] {
  return all[index] ? all.map((c, i) => (i === index ? change(c) : c)) : all;
}

function withNodeAt(
  all: readonly GalaxyArmCurve[],
  { curve, at }: { curve: number; at: number },
): readonly GalaxyArmCurve[] {
  return withCurve(all, curve, (c) => ({ ...c, nodes: insertNode(c.nodes, at) }));
}

function withDrawnDisc(doc: TraceDoc, drawnDisc: DiscGeometry, base: TraceDocBase): TraceDoc {
  return placeDisc(doc, base.traceCurves, base.recipeDisc, { drawnDisc });
}

const scaled = (curve: GalaxyArmCurve, factor: number): GalaxyArmCurve => ({
  ...curve,
  nodes: curve.nodes.map((n) => ({ ...n, width: n.width * factor })),
});

const centreOf = (doc: TraceDoc, base: TraceDocBase): readonly GalaxyOutline[] =>
  doc.centre ?? base.tracedCentre;

const step = (draft: Draft<TraceState>, move: typeof undoHistory<TraceDoc>): TraceState | void => {
  const state = original(draft)!;
  const history = move(state.history);
  if (history === state.history) return;
  return { ...state, history, stroke: null, revision: state.revision + 1 };
};

export const documentSlice = createSlice({
  name: 'document',
  initialState: EMPTY_TRACE_STATE,
  reducers: {
    /** A held point, width square or outline handle follows the pointer. */
    dragged: editing<{ target: TraceDragTarget; at: TraceMark }>(
      (doc, { target, at }, base) =>
        applyDrag(
          target.type === 'ellipse' ? doc : { ...doc, arms: doc.arms ?? base.traceCurves },
          target,
          at,
          base.tracedCentre,
        ),
      'drag',
    ),
    // Only on release: swapping the axes under a held handle would hand the pointer the other one.
    outlineReleased: editing<number>((doc, index) => {
      const e = doc.centre?.[index];
      if (!e || e.a >= e.b) return doc;
      const centre = doc.centre!.map((old, i) => (i === index ? normaliseOutline(e) : old));
      return { ...doc, centre };
    }, 'drag'),
    /** A point added under a press; the drag that follows is the same undo step. */
    nodeInserted: editingCurves(withNodeAt, 'drag'),
    pointAdded: editingCurves(withNodeAt),
    widthScrolled: editingCurves<{ curve: number; node: number; factor: number }>(
      (all, { curve, node, factor }) => {
        const held = all[curve]?.nodes[node];
        if (!held) return all;
        return withCurve(all, curve, (c) => ({
          ...c,
          nodes: setNodeWidth(c.nodes, node, held.width * factor),
        }));
      },
      'wheel',
    ),
    curveWidthSet: editingCurves<{ curve: number; width: number }>(
      (all, { curve, width }) => withCurve(all, curve, (c) => scaled(c, width / meanWidth(c))),
      'width',
    ),
    curveWidened: editingCurves<{ curve: number; factor: number }>((all, { curve, factor }) =>
      withCurve(all, curve, (c) => scaled(c, factor)),
    ),
    curveDrawn: editingCurves<readonly TraceMark[]>((all, points) => [
      ...all,
      curveFromPoints(points, newCurveId(all, 'arm')),
    ]),
    curveDeleted: editingCurves<number>((all, index) =>
      all[index] ? removeCurve(all, all[index].id) : all,
    ),
    nodeRemoved: editingCurves<{ curve: number; node: number }>((all, { curve, node }) => {
      const nodes = all[curve] && removeNode(all[curve].nodes, node);
      return nodes ? withCurve(all, curve, (c) => ({ ...c, nodes })) : all;
    }),
    curveSplit: editingCurves<{ curve: number; node: number }>((all, { curve, node }) =>
      all[curve] ? splitCurve(all, all[curve].id, node) : all,
    ),
    curveKindCycled: editingCurves<number>((all, index) =>
      withCurve(all, index, (c) => ({
        ...c,
        kind: KINDS[((KINDS as readonly (typeof c.kind)[]).indexOf(c.kind) + 1) % KINDS.length]!,
      })),
    ),
    parentCleared: editingCurves<number>((all, index) =>
      withCurve(all, index, (c) => ({ ...c, parent: null })),
    ),
    parentSet: editingCurves<{ curve: number; parent: number }>((all, { curve, parent }) =>
      all[parent]
        ? withCurve(all, curve, (c) => ({ ...c, parent: all[parent]!.id, kind: 'spur' }))
        : all,
    ),
    curvesJoined: editingCurves<{ held: number; hit: number }>((all, { held, hit }) =>
      all[held] && all[hit] ? joinCurves(all, all[held].id, all[hit].id) : all,
    ),
    outlineAdded: editing<GalaxyOutline>((doc, outline, base) => ({
      ...doc,
      centre: [...centreOf(doc, base), outline],
    })),
    outlineRemoved: editing<number>((doc, index, base) => {
      const rest = centreOf(doc, base).filter((_, i) => i !== index);
      // With nothing of the tracer's to deny, deleting the last one unsays it.
      return { ...doc, centre: rest.length || base.tracedCentre.length ? rest : undefined };
    }),
    /** The finder proposes a bar: it takes the bar's place and leaves the bulge. */
    barReplaced: editing<GalaxyOutline>((doc, bar, base) => {
      const { bulge } = centreParts(centreOf(doc, base));
      return { ...doc, centre: bulge ? [bulge, bar] : [bar] };
    }),
    doneToggled: editing<void>((doc) => ({ ...doc, done: doc.done ? undefined : true })),
    /** A disc drawn in the editor; unlike a proposal taken, it keeps the editor open. */
    discDrawn: editing(withDrawnDisc, 'disc'),
    discProposalUsed: editing(withDrawnDisc, 'disc'),
    discAligned: editing<DiscAlignment>(
      (doc, alignment, base) => placeDisc(doc, base.traceCurves, base.recipeDisc, { alignment }),
      'align',
    ),
    // Every pointer release ends one; most have none to end.
    strokeEnded: (draft) => {
      const state = original(draft)!;
      if (state.stroke === null && state.history.step === null) return;
      return { ...state, history: { ...state.history, step: null }, stroke: null };
    },
    undone: (draft) => step(draft, undoHistory),
    redone: (draft) => step(draft, redoHistory),
  },
  extraReducers: (builder) => {
    builder
      .addCase(subjectCleared, () => EMPTY_TRACE_STATE)
      .addCase(galaxyLoaded, (_, { payload }) => ({
        ...EMPTY_TRACE_STATE,
        history: startHistory(payload.doc),
        base: payload.base,
      }));
  },
});

export const {
  dragged,
  outlineReleased,
  nodeInserted,
  pointAdded,
  widthScrolled,
  curveWidthSet,
  curveWidened,
  curveDrawn,
  curveDeleted,
  nodeRemoved,
  curveSplit,
  curveKindCycled,
  parentCleared,
  parentSet,
  curvesJoined,
  outlineAdded,
  outlineRemoved,
  barReplaced,
  doneToggled,
  discDrawn,
  discProposalUsed,
  discAligned,
  strokeEnded,
  undone,
  redone,
} = documentSlice.actions;
