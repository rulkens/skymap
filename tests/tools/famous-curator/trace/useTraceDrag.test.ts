// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { useReducer } from 'react';
import { describe, expect, it } from 'vitest';
import { startHistory } from '../../../../src/utils/history/startHistory';
import { useTraceDrag } from '../../../../tools/famous-curator/ui/trace/hooks/useTraceDrag';
import {
  EMPTY_TRACE_STATE,
  traceReducer,
} from '../../../../tools/famous-curator/ui/trace/utils/traceReducer';

const nodes = [0, 0.5, 1].map((angle) => ({
  angle,
  radius: 0.3 + angle / 5,
  width: 0.05,
  contrast: 0.5,
}));

describe('useTraceDrag', () => {
  it('adds a point and drags it by one press, as one undo step', () => {
    const curve = {
      id: 'arm-1',
      look: null,
      kind: 'arm' as const,
      parent: null,
      significance: 1,
      nodes,
    };
    const { result } = renderHook(() => {
      const [state, dispatch] = useReducer(traceReducer, {
        ...EMPTY_TRACE_STATE,
        history: startHistory({ ...EMPTY_TRACE_STATE.history.now, arms: [curve] }),
      });
      const drag = useTraceDrag({
        edit: (change, stroke) => dispatch({ type: 'edit', edit: change, stroke }),
        endStroke: () => dispatch({ type: 'endStroke' }),
        select: () => {},
        traceCurves: [curve],
        centre: [],
      });
      return { state, drag };
    });
    act(() => result.current.drag.insert(0, nodes, 0.5));
    act(() => result.current.drag.point({ angle: 0.3, radius: 0.5 }));
    act(() => result.current.drag.release());
    expect(result.current.state.history.now.arms![0]!.nodes[1]!.radius).toBeCloseTo(0.5);
    expect(result.current.state.history.past).toHaveLength(1);
  });

  it('widens a point by many wheel steps as one undo step', () => {
    const curve = {
      id: 'arm-1',
      look: null,
      kind: 'arm' as const,
      parent: null,
      significance: 1,
      nodes,
    };
    const { result } = renderHook(() => {
      const [state, dispatch] = useReducer(traceReducer, {
        ...EMPTY_TRACE_STATE,
        history: startHistory({ ...EMPTY_TRACE_STATE.history.now, arms: [curve] }),
      });
      const drag = useTraceDrag({
        edit: (change, stroke) => dispatch({ type: 'edit', edit: change, stroke }),
        endStroke: () => dispatch({ type: 'endStroke' }),
        select: () => {},
        traceCurves: [curve],
        centre: [],
      });
      return { state, drag };
    });
    act(() => result.current.drag.scrollWidth(0, 1, 2));
    act(() => result.current.drag.scrollWidth(0, 1, 2));
    act(() => result.current.drag.endScroll());
    expect(result.current.state.history.now.arms![0]!.nodes[1]!.width).toBeCloseTo(0.2);
    expect(result.current.state.history.past).toHaveLength(1);
  });
});
