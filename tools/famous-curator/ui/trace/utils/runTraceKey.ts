import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceSession } from '../../../@types/trace/TraceSession';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { closestOnCurve } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/closestOnCurve';
import { insertNode } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/insertNode';
import { removeNode } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/removeNode';
import { centreParts } from '../../../../../src/layers/milkyWay/document/utils/centreParts';
import { curveFromPoints } from './curveFromPoints';
import { newCurveId } from '../../../../../src/layers/milkyWay/document/utils/arms/newCurveId';
import { removeCurve } from '../../../../../src/layers/milkyWay/document/utils/arms/removeCurve';
import { splitCurve } from '../../../../../src/layers/milkyWay/document/utils/arms/splitCurve';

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
const KINDS = ['arm', 'spur', 'filament'] as const;

/** One key press of the trace view. Returns false for a key it does not use. */
export function runTraceKey(key: string, s: TraceSession): boolean {
  const { selection, curves } = s;
  const index = selection.curve;
  const curve = index === null ? undefined : curves[index];

  const editCurves = (
    change: (all: readonly GalaxyArmCurve[]) => readonly GalaxyArmCurve[],
  ): void =>
    s.edit((doc) => {
      const base = doc.arms ?? s.traceCurves;
      const next = change(base);
      return next === base ? doc : { ...doc, arms: next };
    });
  const editCurve = (change: (c: GalaxyArmCurve) => GalaxyArmCurve): void => {
    if (index !== null) editCurves((all) => all.map((c, i) => (i === index ? change(c) : c)));
  };

  if (key === 'Tab') s.toggleHidden();
  else if (s.hidden && !UNEDITING.includes(key) && !(key in TOGGLES)) return false;
  else if (key === 'n' || key === 'p') s.step(key === 'n' ? 1 : -1);
  else if (key in TOGGLES) {
    const name = TOGGLES[key]!;
    s.setView({ [name]: !s.view[name] });
  } else if (key === 'w') s.setView({ wipe: s.view.wipe > 0 ? 0 : 0.5, dust: true });
  else if (key === '[' || key === ']')
    s.setView({ seamDeg: s.view.seamDeg + (key === '[' ? -30 : 30) });
  else if (key === 'z') s.resetZoom();
  else if (key === 'y') s.toggleDiscEditor();
  else if (key === 'Escape') {
    s.select({ curve: null, node: null, ellipse: null, pending: null, draft: null });
  } else if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(key)) {
    if (curves.length === 0) return true;
    const by = key === 'j' || key === 'ArrowDown' ? 1 : -1;
    const from = index ?? (by > 0 ? -1 : 0);
    s.select({ curve: (from + by + curves.length) % curves.length, node: null, ellipse: null });
  } else if (key === 'a') s.select({ draft: [], curve: null, node: null, ellipse: null });
  else if (key === 'Enter') {
    const draft = selection.draft;
    if (draft && draft.length > 1) {
      editCurves((all) => [...all, curveFromPoints(draft, newCurveId(all, 'arm'))]);
      s.select({ draft: null, curve: curves.length });
    }
  } else if (key === 'Delete' || key === 'Backspace') {
    if (selection.draft) s.select({ draft: selection.draft.slice(0, -1) });
    else if (selection.ellipse !== null) {
      const rest = s.centre.filter((_, i) => i !== selection.ellipse);
      // With nothing of the tracer's to deny, deleting the last one unsays it.
      const centre = rest.length > 0 || s.traced?.centre ? rest : undefined;
      s.edit((doc) => ({ ...doc, centre }));
      s.select({ ellipse: null });
    } else if (selection.node !== null) {
      // A held point never falls through to deleting the arm.
      const node = selection.node;
      const rest = curve && removeNode(curve.nodes, node);
      if (rest) {
        editCurve((c) => ({ ...c, nodes: rest }));
        s.select({ node: Math.min(node, rest.length - 1) });
      }
    } else if (index !== null) {
      editCurves((all) => removeCurve(all, curve!.id));
      s.select({ curve: null, node: null });
    }
  } else if (key === 'r') {
    const count = s.centre.length;
    if (count < 2) {
      // The second is the other kind.
      const size = centreParts(s.centre).bulge ? { a: 0.35, b: 0.1 } : { a: 0.2, b: 0.16 };
      s.edit((doc) => ({ ...doc, centre: [...s.centre, { angle: 0, ...size }] }));
      s.select({ ellipse: count, curve: null, node: null });
    } else {
      const next = selection.ellipse === null ? 0 : (selection.ellipse + 1) % count;
      s.select({ ellipse: next, curve: null, node: null });
    }
    s.setView({ ellipses: true });
  } else if (!curve || index === null) return false;
  else if (key === 't') {
    editCurve((c) => ({
      ...c,
      kind: KINDS[((KINDS as readonly (typeof c.kind)[]).indexOf(c.kind) + 1) % KINDS.length]!,
    }));
  } else if (key === 'o') s.select({ pending: 'join' });
  else if (key === 'q') {
    if (curve.parent !== null) editCurve((c) => ({ ...c, parent: null }));
    else s.select({ pending: 'parent' });
  } else if (key === 's') {
    if (selection.node !== null) editCurves((all) => splitCurve(all, curve.id, selection.node!));
  } else if (key === 'l') {
    // A node on the crest where the cursor is closest, so a long segment can be bent.
    const at = s.cursor();
    if (!at) return true;
    const place = (n: { angle: number; radius: number }) =>
      [n.radius * Math.cos(n.angle), n.radius * Math.sin(n.angle)] as const;
    const hit = closestOnCurve(curve.nodes, place(at), place);
    if (hit) {
      editCurve((c) => ({ ...c, nodes: insertNode(c.nodes, hit.at) }));
      s.select({ node: Math.floor(hit.at) + 1 });
    }
  } else if (key === '-' || key === '=') {
    const k = key === '-' ? 1 / 1.15 : 1.15;
    editCurve((c) => ({ ...c, nodes: c.nodes.map((n) => ({ ...n, width: n.width * k })) }));
  } else return false;
  return true;
}
