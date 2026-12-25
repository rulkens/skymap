import { call, spawn } from 'typed-redux-saga';

/**
 * A watcher on its own: a throw in it is reported and it watches again, instead of ending the root
 * saga and autosave with it.
 */
export function* guardedSaga(watcher: () => Generator) {
  yield* spawn(function* () {
    for (;;) {
      try {
        yield* call(watcher);
        return;
      } catch (error) {
        console.error(error);
      }
    }
  });
}
