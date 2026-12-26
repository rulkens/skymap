// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createTraceDrag } from '../../../../tools/famous-curator/ui/trace/utils/createTraceDrag';
import { traceStoreWith } from './traceStoreWith';

const nodes = [0, 0.5, 1].map((angle) => ({
  angle,
  radius: 0.3 + angle / 5,
  width: 0.05,
  contrast: 0.5,
}));
const curve = {
  id: 'arm-1',
  look: null,
  kind: 'arm' as const,
  parent: null,
  significance: 1,
  nodes,
};

describe('createTraceDrag', () => {
  it('adds a point and drags it by one press, as one undo step', () => {
    const store = traceStoreWith([curve]);
    const drag = createTraceDrag(store.dispatch);
    drag.insert(0, 0.5);
    drag.point({ angle: 0.3, radius: 0.5 });
    drag.release();
    const { history } = store.getState().document;
    expect(history.now.arms![0]!.nodes[1]!.radius).toBeCloseTo(0.5);
    expect(history.past).toHaveLength(1);
  });

  it('widens a point by many wheel steps as one undo step', () => {
    const store = traceStoreWith([curve]);
    const drag = createTraceDrag(store.dispatch);
    drag.scrollWidth(0, 1, 2);
    drag.scrollWidth(0, 1, 2);
    drag.endScroll();
    const { history } = store.getState().document;
    expect(history.now.arms![0]!.nodes[1]!.width).toBeCloseTo(0.2);
    expect(history.past).toHaveLength(1);
  });

  it('takes hold with the main button only', () => {
    const store = traceStoreWith([curve]);
    const drag = createTraceDrag(store.dispatch);
    const press = { button: 2, stopPropagation: () => {} } as React.PointerEvent;
    drag.grab({ type: 'node', curve: 0, node: 1 }, press);
    drag.point({ angle: 0.3, radius: 0.9 });
    drag.release();
    expect(store.getState().document.history.past).toHaveLength(0);
  });
});
