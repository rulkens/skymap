import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import { takeEvery } from 'typed-redux-saga';
import { describe, expect, it, vi } from 'vitest';
import { guardedSaga } from '../../../../tools/famous-curator/ui/store/guardedSaga';

describe('guardedSaga', () => {
  it('watches again after a throw, and leaves the watchers beside it running', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const seen: string[] = [];
    const sagas = createSagaMiddleware({ onError: () => {} });
    const store = configureStore({
      reducer: (s = 0) => s,
      middleware: (defaults) => defaults().concat(sagas),
    });
    sagas.run(function* () {
      yield* guardedSaga(function* () {
        yield* takeEvery('thrown', () => {
          throw new Error('one bad action');
        });
      });
      yield* guardedSaga(function* () {
        yield* takeEvery('*', (a) => void seen.push(a.type));
      });
    });
    store.dispatch({ type: 'thrown' });
    store.dispatch({ type: 'thrown' });
    store.dispatch({ type: 'after' });
    expect(seen).toEqual(['thrown', 'thrown', 'after']);
    expect(console.error).toHaveBeenCalledTimes(2);
  });
});
