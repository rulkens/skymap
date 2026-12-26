// @vitest-environment jsdom
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { selectionChanged } from '../../../../tools/famous-curator/ui/state/selection/selectionSlice';
import { useTraceKeys } from '../../../../tools/famous-curator/ui/trace/hooks/useTraceKeys';
import { traceStoreWith } from './traceStoreWith';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

/** The keys over a store drawing an arm, and a focused element of `html`. */
function focused(html: string) {
  const store = traceStoreWith([]);
  const session = {
    getState: store.getState,
    dispatch: store.dispatch,
    cursor: () => null,
    release: () => {},
  };
  renderHook(() => useTraceKeys(session));
  store.dispatch(selectionChanged({ draft: [0, 0.4].map((angle) => ({ angle, radius: 0.5 })) }));
  document.body.innerHTML = html;
  const element = document.body.firstElementChild as HTMLElement;
  element.focus();
  return { store, element };
}

describe('useTraceKeys', () => {
  it('leaves Enter to a focused button', () => {
    const { store, element } = focused('<button>Arm</button>');
    expect(fireEvent.keyDown(element, { key: 'Enter' })).toBe(true);
    expect(store.getState().selection.draft).toHaveLength(2);
  });

  it.each(['<input type="range">', '<input type="radio">', '<select></select>'])(
    'leaves the arrows to %s',
    (html) => {
      const { element } = focused(html);
      expect(fireEvent.keyDown(element, { key: 'ArrowDown' })).toBe(true);
    },
  );

  it('keeps its letters over a focused button', () => {
    const { store, element } = focused('<button>Arm</button>');
    fireEvent.keyDown(element, { key: 'Escape' });
    expect(store.getState().selection.draft).toBeNull();
  });

  it('runs undo and redo from the modifier keys', () => {
    const { store } = focused('<div></div>');
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(store.getState().selection.draft).toHaveLength(1);
  });
});
