import { describe, expect, it, vi } from 'vitest';
import { centreParts } from '../../../../src/layers/milkyWay/document/utils/centreParts';
import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceDoc } from '../../../../tools/famous-curator/@types/trace/TraceDoc';
import type { TraceSession } from '../../../../tools/famous-curator/@types/trace/TraceSession';
import { runTraceKey } from '../../../../tools/famous-curator/ui/trace/utils/runTraceKey';

/** Press Delete on one arm of `angles`, with node `node` held, and return what is left. */
function press(angles: number[], node: number | null) {
  const nodes = angles.map((angle) => ({ angle, radius: 0.5, width: 0.05, contrast: 0.5 }));
  const curves: GalaxyArmCurve[] = [
    { id: 'arm-1', look: null, kind: 'arm', parent: null, significance: 1, nodes },
  ];
  let doc = { arms: curves } as unknown as TraceDoc;
  const select = vi.fn();
  const session = {
    selection: { curve: 0, node, ellipse: null, pending: null, draft: null },
    curves,
    select,
    edit: (change: (d: TraceDoc) => TraceDoc) => (doc = change(doc)),
  } as unknown as TraceSession;
  runTraceKey('Delete', session);
  return { left: doc.arms!.map((c) => c.nodes.map((n) => n.angle)), select };
}

describe('Delete in the trace view', () => {
  it('takes the held point, not the arm, and holds its neighbour', () => {
    const { left, select } = press([0, 1, 2], 2);
    expect(left).toEqual([[0, 1]]);
    expect(select).toHaveBeenCalledWith({ node: 1 });
    expect(press([0, 1, 2], 0).select).toHaveBeenCalledWith({ node: 0 });
  });

  it('keeps an arm that cannot lose its held point', () => {
    expect(press([0, 1], 1).left).toEqual([[0, 1]]);
  });

  it('takes the arm when no point is held', () => {
    expect(press([0, 1, 2], null).left).toEqual([]);
  });
});

describe('r in the trace view', () => {
  it('adds a bulge, then a bar, and Delete takes the selected one', () => {
    let doc = {} as TraceDoc;
    const press = (key: string, ellipse: number | null = null) =>
      runTraceKey(key, {
        selection: { curve: null, node: null, ellipse, pending: null, draft: null },
        centre: doc.centre ?? [],
        curves: [],
        traced: null,
        select: () => {},
        setView: () => {},
        edit: (change: (d: TraceDoc) => TraceDoc) => (doc = change(doc)),
      } as unknown as TraceSession);
    press('r');
    press('r');
    expect(centreParts(doc.centre!)).toEqual({ bulge: doc.centre![0], bar: doc.centre![1] });
    press('Delete', 0);
    expect(centreParts(doc.centre!)).toEqual({ bar: doc.centre![0] });
    press('Delete', 0);
    expect(doc.centre).toBeUndefined();
  });
});

describe('Tab in the trace view', () => {
  it('flips only the hiding, and Delete does nothing until it is flipped back', () => {
    const edit = vi.fn();
    const select = vi.fn();
    const setView = vi.fn();
    let hidden = false;
    const session = () =>
      ({
        selection: { curve: 0, node: 0, ellipse: null, pending: null, draft: null },
        curves: [],
        hidden,
        toggleHidden: () => (hidden = !hidden),
        edit,
        select,
        setView,
      }) as unknown as TraceSession;
    runTraceKey('Tab', session());
    runTraceKey('Delete', session());
    runTraceKey('Escape', session());
    runTraceKey('Tab', session());
    expect(hidden).toBe(false);
    expect([edit, select, setView].flatMap((f) => f.mock.calls)).toEqual([]);
  });
});
