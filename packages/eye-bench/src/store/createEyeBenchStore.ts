/**
 * createEyeBenchStore — a factory, not a singleton, mirroring the MCPM workbench's. The saga
 * context carries the mutable `resources` bag (canvas, GPU objects, frame waiters) that the
 * serialisable state cannot hold; it is set before the sagas run, so none can race an unset one.
 */
import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import type { EyeBenchResources } from '../../@types/render/EyeBenchResources';
import { rootReducer } from './rootReducer';
import { mainSaga } from './rootSaga';
import type { RootState } from '../../@types/store/RootState';

export function createEyeBenchStore(
  resources: EyeBenchResources,
  preloadedState?: Partial<RootState>,
) {
  const sagaMiddleware = createSagaMiddleware({ context: { resources } });
  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(sagaMiddleware),
  });
  sagaMiddleware.run(mainSaga);
  return store;
}
