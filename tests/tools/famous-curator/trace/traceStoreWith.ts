import { galaxyLoaded } from '../../../../tools/famous-curator/ui/state/subject/subjectSlice';
import { createTraceStore } from '../../../../tools/famous-curator/ui/store/createTraceStore';
import type { GalaxyArmCurve } from '../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceSubject } from '../../../../tools/famous-curator/@types/trace/TraceSubject';

/** A trace store with a galaxy open on `curves`, without loading one. */
export function traceStoreWith(curves: readonly GalaxyArmCurve[]) {
  const { store } = createTraceStore();
  store.dispatch(
    galaxyLoaded({
      subject: { id: 'm1', photo: { disc: null } } as TraceSubject,
      width: 100,
      height: 100,
      doc: { alignment: { rotationDeg: 0, scale: 1 }, drawnDisc: null, arms: curves },
      base: { traceCurves: curves, tracedCentre: [], recipeDisc: null },
    }),
  );
  return store;
}
