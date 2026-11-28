import type { rootReducer } from '../../src/store/rootReducer';

/** The bench store's state, derived from the reducer so it cannot drift. */
export type RootState = ReturnType<typeof rootReducer>;
