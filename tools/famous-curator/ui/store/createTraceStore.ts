import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import type { TraceResources } from '../../@types/trace/TraceResources';
import { DEFAULT_VIEW_STATE } from '../state/view/viewSlice';
import { storedViewSettings } from '../trace/utils/storedViewSettings';
import { rootReducer } from './rootReducer';
import { rootSaga } from './rootSaga';

/** A factory, not a module singleton: the trace view makes one each time it is opened. */
export function createTraceStore() {
  const resources: TraceResources = { images: null };
  const sagaMiddleware = createSagaMiddleware({ context: { resources } });
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: { view: { ...DEFAULT_VIEW_STATE, settings: storedViewSettings() } },
    // The development checks and the devtools walk the whole state on every action, and a drag
    // sends one a frame.
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: false,
        immutableCheck: false,
        serializableCheck: false,
      }).concat(sagaMiddleware),
    devTools: false,
  });
  sagaMiddleware.run(rootSaga);
  return { store, resources };
}
