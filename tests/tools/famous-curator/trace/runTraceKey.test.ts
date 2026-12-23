// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { centreParts } from '../../../../src/utils/galaxy/structure/centreParts';
import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import { selectionChanged } from '../../../../tools/famous-curator/ui/state/selection/selectionSlice';
import { runTraceKey } from '../../../../tools/famous-curator/ui/trace/utils/runTraceKey';
import { traceStoreWith } from './traceStoreWith';

function open(curves: GalaxyArmCurve[]) {
  const store = traceStoreWith(curves);
  const session = {
    getState: store.getState,
    dispatch: store.dispatch,
    cursor: () => null,
    release: () => {},
  };
  return { store, press: (key: string) => runTraceKey(key, session) };
}

const arm = (angles: number[]): GalaxyArmCurve => ({
  id: 'arm-1',
  look: null,
  kind: 'arm',
  parent: null,
  significance: 1,
  nodes: angles.map((angle) => ({ angle, radius: 0.5, width: 0.05, contrast: 0.5 })),
});

/** Press Delete on one arm of `angles`, with node `node` held, and return what is left. */
function pressDelete(angles: number[], node: number | null) {
  const { store, press } = open([arm(angles)]);
  store.dispatch(selectionChanged({ node }));
  press('Delete');
  const { document, selection } = store.getState();
  return {
    left: document.history.now.arms!.map((c) => c.nodes.map((n) => n.angle)),
    held: selection.node,
  };
}

describe('Delete in the trace view', () => {
  it('takes the held point, not the arm, and holds its neighbour', () => {
    expect(pressDelete([0, 1, 2], 2)).toEqual({ left: [[0, 1]], held: 1 });
    expect(pressDelete([0, 1, 2], 0).held).toBe(0);
  });

  it('keeps an arm that cannot lose its held point', () => {
    expect(pressDelete([0, 1], 1).left).toEqual([[0, 1]]);
  });

  it('takes the arm when no point is held', () => {
    expect(pressDelete([0, 1, 2], null).left).toEqual([]);
  });
});

describe('r in the trace view', () => {
  it('adds a bulge, then a bar, and Delete takes the selected one', () => {
    const { store, press } = open([]);
    const centre = () => store.getState().document.history.now.centre;
    const remove = () => {
      store.dispatch(selectionChanged({ ellipse: 0 }));
      press('Delete');
    };
    press('r');
    press('r');
    expect(centreParts(centre()!)).toEqual({ bulge: centre()![0], bar: centre()![1] });
    remove();
    expect(centreParts(centre()!)).toEqual({ bar: centre()![0] });
    remove();
    expect(centre()).toBeUndefined();
  });
});

describe('Tab in the trace view', () => {
  it('flips only the hiding, and Delete does nothing until it is flipped back', () => {
    const { store, press } = open([arm([0, 1, 2])]);
    store.dispatch(selectionChanged({ node: 0 }));
    const { document, selection, view } = store.getState();
    press('Tab');
    press('Delete');
    press('Escape');
    press('Tab');
    const after = store.getState();
    expect(after.view.hidden).toBe(false);
    expect(after.document).toBe(document);
    expect(after.selection).toBe(selection);
    expect(after.view.settings).toBe(view.settings);
  });
});
