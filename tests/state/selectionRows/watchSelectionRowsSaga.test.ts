/**
 * watchSelectionRowsSaga — integration tests over a real store + saga middleware.
 *
 * Two core scenarios:
 *   1. A ref change immediately re-extracts the matching slot (cloud present).
 *   2. A deep link where the cloud is absent on dispatch: the row stays null
 *      until a subsequent `engineSourceCountReported` signals the cloud
 *      arrived, at which point the saga fills the still-null slot.
 *
 * Like `tierSaga.test.ts`, these tests wire a real store with redux-saga and
 * flush a macrotask after each dispatch — `takeEvery` schedules its worker on
 * a macrotask so a bare microtask flush is not sufficient.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import createSagaMiddleware from 'redux-saga';
import { configureStore, type Action, type Middleware } from '@reduxjs/toolkit';

import { rootReducer } from '../../../src/store/rootReducer';
import { watchSelectionRowsSaga } from '../../../src/state/selectionRows/watchSelectionRowsSaga';
import {
  updateSelectionHover,
  updateSelectionSelect,
  updateSelectionFocus,
  clearSelection,
  requestRetired,
} from '../../../src/state/selection/selectionSlice';
import {
  engineSourceCountReported,
  factsReported,
  layerFactsSeeded,
  engineStatusChanged,
} from '../../../src/state/engine/engineSlice';
import type { StructureInfo } from '../../../src/@types/data/structure/StructureInfo';
import { setSimDays, pause } from '../../../src/state/time/timeSlice';
import { deriveBodyStates } from '../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../src/data/time/constJ2000';
import { selectionRoute, selectionRowsRoute } from '../../../src/store/constants';
import { requestFocus } from '../../../src/state/selection/requestFocus';
import { selectFocusId } from '../../../src/state/selection/selectors';
import { makeGalaxyCatalog } from '../../fixtures/makeGalaxyCatalog';
import {
  buildStarOctree,
  type OctreeLeafStar,
  type StarOctreeGrid,
} from '../../../tools/stars/buildStarOctree';
import {
  encodeSkstCatalog,
  decodeSkstCatalog,
} from '../../../src/data/starCatalog/starCatalogFormat';
import { selectionResolverOver } from '../../support/selectionResolverOver';
import type {
  GalaxyRowFixture,
  StarRowFixture,
  StructureRowFixture,
} from '../../support/selectionResolverOver';
import type { GalaxyCatalog } from '../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { Octree } from '../../../src/@types/octree/Octree';
import { starOctreeFromSkst } from '../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import type { StarColumns } from '../../../src/layers/starCatalog/survey/@types/StarColumns';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';
import type { PlacedRow } from '../../../src/@types/engine/selection/PlacedRow';
import type { FocusResolution } from '../../../src/@types/engine/selection/FocusResolution';
import type { SelectionRefBase } from '../../../src/@types/engine/selection/SelectionRefBase';
import type { SelectionRowBase } from '../../../src/@types/engine/selection/SelectionRowBase';

const flush = () => new Promise((r) => setTimeout(r, 0));

function makeCloud(): GalaxyCatalog {
  return makeGalaxyCatalog(1, {
    positions: new Float32Array([10, 20, 30]),
    spectroscopicZ: new Float32Array([0.0123]),
    magU: new Float32Array([18.1]),
    magG: new Float32Array([17.4]),
    magR: new Float32Array([16.9]),
    magI: new Float32Array([16.6]),
    magZ: new Float32Array([16.4]),
    // CORRECTION: GalaxyCatalog.objIDs is BigUint64Array (unsigned), not BigInt64Array.
    objIDs: new BigUint64Array([1237668n]),
    diameterKpc: new Float32Array([42]),
    axisRatio: new Float32Array([0.7]),
    positionAngleDeg: new Float32Array([35]),
  });
}

// A one-leaf star octree round-tripped through the real encode/decode path, so
// resolveStarRecord (which extractSelectionRow's star arm calls) resolves record
// index 0 to a real row. Two stars keep the leaf non-degenerate; index 0 lands
// in the dense leaf at grid origin, an exact reconstruction.
const STAR_GRID: StarOctreeGrid = { mortonBitsPerAxis: 9, cellEdgePc: 1.0, gridOrigin: [0, 0, 0] };
async function makeStarCatalog(): Promise<Octree<StarColumns>> {
  const stars: OctreeLeafStar[] = [
    { mortonIndex: 0, offset: [1, 2, 3], absMag: 5, bpRp: 0.3 },
    { mortonIndex: 0, offset: [4, 5, 6], absMag: 5, bpRp: 0.3 },
  ];
  return starOctreeFromSkst(
    await decodeSkstCatalog(await encodeSkstCatalog(buildStarOctree(stars, STAR_GRID))),
  );
}

describe('watchSelectionRowsSaga', () => {
  let store: ReturnType<typeof build>;
  // Mutable: the cloud is absent at first (deep-link), then arrives.
  let cloudPresent = false;
  // Mutable star catalog: null until the star bin commits (deep-link race).
  let starCatalog: Octree<StarColumns> | null = null;
  let structure: StructureInfo | null = null;

  function build() {
    const sagaMiddleware = createSagaMiddleware();
    const s = configureStore({
      reducer: rootReducer,
      middleware: (g) => g().concat(sagaMiddleware),
    });
    // The galaxyCatalog Layer's slice of the composed resolver, read LIVE so
    // the deferral cases can land the cloud mid-test.
    const galaxies = {
      get catalogs() {
        return cloudPresent ? new Map([['sdss', makeCloud()]]) : new Map();
      },
    } as unknown as GalaxyRowFixture;
    const structures: StructureRowFixture = { byId: () => structure, byCategory: () => [] };
    // The starCatalog Layer's slice of the composed resolver, read LIVE like
    // `galaxies` above so the deferral case can land the bin mid-test.
    const stars = {
      renderer: {
        resources: {
          get sources() {
            return new Map(starCatalog ? [['gaiaStars', { octree: starCatalog }]] : []);
          },
        },
      },
    } as unknown as StarRowFixture;
    sagaMiddleware.run(watchSelectionRowsSaga);
    sagaMiddleware.setContext({
      selection: selectionResolverOver(structures, galaxies, stars),
    });
    return s;
  }

  beforeEach(() => {
    cloudPresent = true;
    starCatalog = null;
    store = build();
  });

  it('a ref change re-extracts that slot into selectionRows', async () => {
    store.dispatch(updateSelectionSelect({ type: 'galaxyCatalog', source: 'sdss', index: 0 }));
    await flush();
    expect(store.getState()[selectionRowsRoute].select).toMatchObject({
      type: 'galaxyCatalog',
      objId: '1237668',
    });
  });

  it('stores the durable id for the select and hover slots, not only focus', async () => {
    const ref = { type: 'galaxyCatalog', source: 'sdss', index: 0 } as const;
    store.dispatch(updateSelectionSelect(ref));
    store.dispatch(updateSelectionHover(ref));
    await flush();
    expect(store.getState()[selectionRowsRoute].ids).toEqual({
      hover: { id: 'sdss-1237668', ref },
      select: { id: 'sdss-1237668', ref },
      focus: null,
    });
  });

  it('clearSelection re-extracts select + focus rows to null, leaving hover untouched', async () => {
    // Regression: clearSelection (Esc / InfoCard ×) nulls the select+focus REFS,
    // but the reconciler must also null the derived ROWS — otherwise the InfoCard,
    // focus ring, and receding-focus subsystem (all read the rows) stay stuck and
    // Esc appears to do nothing.
    const ref = { type: 'galaxyCatalog', source: 'sdss', index: 0 } as const;
    store.dispatch(updateSelectionHover(ref));
    store.dispatch(updateSelectionSelect(ref));
    store.dispatch(updateSelectionFocus(ref));
    await flush();
    expect(store.getState()[selectionRowsRoute].select).not.toBeNull();
    expect(store.getState()[selectionRowsRoute].focus).not.toBeNull();

    expect(store.getState()[selectionRowsRoute].ids.focus?.id).toBe('sdss-1237668');

    store.dispatch(clearSelection());
    await flush();
    expect(store.getState()[selectionRowsRoute].select).toBeNull();
    expect(store.getState()[selectionRowsRoute].focus).toBeNull();
    expect(store.getState()[selectionRowsRoute].ids.focus).toBeNull();
    // clearSelection leaves hover alone (it clears select + focus only).
    expect(store.getState()[selectionRowsRoute].hover).not.toBeNull();
  });

  it('a deep link defers: ref present but cloud absent → null row; the count pulse fills it', async () => {
    cloudPresent = false;
    store.dispatch(updateSelectionFocus({ type: 'galaxyCatalog', source: 'sdss', index: 0 }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toBeNull();
    expect(store.getState()[selectionRowsRoute].ids.focus).toBeNull();

    cloudPresent = true;
    store.dispatch(engineSourceCountReported({ source: 'sdss', count: 1 }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toMatchObject({
      type: 'galaxyCatalog',
      objId: '1237668',
    });
    expect(store.getState()[selectionRowsRoute].ids.focus?.id).toBe('sdss-1237668');
  });

  it('a star deep link fills on engineSourceCountReported (every source reports the same one pulse)', async () => {
    // Every catalog, star bin or galaxy cloud, commits through the one
    // engineSourceCountReported pulse. A star deep link resolves its ref at
    // bootstrap, before the bin loads → null row, so the gap-fill must wake on
    // that pulse or the star focus row stays null forever (the camera arrives
    // via watchFocusTweenSaga, but no InfoCard/body).
    starCatalog = null;
    store.dispatch(updateSelectionFocus({ type: 'starCatalog', source: 'gaiaStars', index: 0 }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toBeNull();

    starCatalog = await makeStarCatalog();
    store.dispatch(engineSourceCountReported({ source: 'gaiaStars', count: 2 }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toMatchObject({
      type: 'starCatalog',
      index: 0,
    });
  });

  it("a structure deep link fills on the structure Layer's facts report", async () => {
    structure = null;
    store.dispatch(
      layerFactsSeeded({
        layer: 'structure',
        facts: { counts: {}, searchList: [], bulk: 'loading' },
      }),
    );
    store.dispatch(updateSelectionFocus({ type: 'structure', id: 'cluster-virgo-m87' }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toBeNull();
    // Regression: the structure encoder reads only the ref, so the id used to
    // publish (URL, dome status) while the row was still unresolvable.
    expect(store.getState()[selectionRowsRoute].ids.focus).toBeNull();

    structure = { id: 'cluster-virgo-m87', category: 'galaxy-cluster' } as unknown as StructureInfo;
    store.dispatch(factsReported({ layer: 'structure', patch: { bulk: 'ready' } }));
    await flush();
    expect(store.getState()[selectionRowsRoute].focus).toMatchObject({ id: 'cluster-virgo-m87' });
    expect(store.getState()[selectionRowsRoute].ids.focus?.id).toBe('cluster-virgo-m87');
  });

  it('a milkyWay deep link fills on engineStatusChanged (a Layer-only kind, resolvable only once its row lands)', async () => {
    // A Layer-kind ref (milkyWay) is unresolvable until createLayers appends
    // its row — this flag stands in for that, flipped once "createLayers" has
    // run. `wireSlots` dispatches 'loading' synchronously right after, with
    // no catalog pulse involved, so this gap-fill's own wake needs its own
    // resolver stub rather than riding the shared `build()` fixture.
    let layerRowsLanded = false;
    const sagaMiddleware = createSagaMiddleware();
    const layerStore = configureStore({
      reducer: rootReducer,
      middleware: (g) => g().concat(sagaMiddleware),
    });
    sagaMiddleware.run(watchSelectionRowsSaga);
    sagaMiddleware.setContext({
      selection: {
        extractRow: () => (layerRowsLanded ? { type: 'milkyWay' } : null),
        focusIdOf: () => 'milkyWay',
      },
    });

    layerStore.dispatch(updateSelectionFocus({ type: 'milkyWay' }));
    await flush();
    expect(layerStore.getState()[selectionRowsRoute].focus).toBeNull();

    layerRowsLanded = true;
    layerStore.dispatch(engineStatusChanged({ kind: 'loading' }));
    await flush();
    expect(layerStore.getState()[selectionRowsRoute].focus).toMatchObject({ type: 'milkyWay' });
  });

  it('a body ref resolves its position at the LIVE sim instant, not a fixed epoch', async () => {
    // Regression: extractSelectionRow's body arm used to derive against a
    // hardcoded J2000 epoch regardless of the running sim clock. Pin the clock
    // to a known instant well past J2000 and assert the row tracks it.
    const SIM_DAYS = CONST_J2000 + 200; // ~200 days along Earth's orbit
    store.dispatch(setSimDays({ simDays: SIM_DAYS, nowMs: 0 }));
    store.dispatch(pause({ nowMs: 0 }));

    store.dispatch(updateSelectionFocus({ type: 'body', id: asSceneBodyId('earth') }));
    await flush();

    const row = store.getState()[selectionRowsRoute].focus;
    const expectedPos = deriveBodyStates(SIM_DAYS).get(asSceneBodyId('earth'))!.positionMpc;
    const j2000Pos = deriveBodyStates(CONST_J2000).get(asSceneBodyId('earth'))!.positionMpc;
    expect(row).toMatchObject({ type: 'body', id: 'earth', positionMpc: [...expectedPos] });
    expect((row as PlacedRow).positionMpc).not.toEqual([...j2000Pos]);
  });

  describe('re-anchor after a reload', () => {
    const at = (index: number) => ({ type: 'galaxyCatalog', source: 'sdss', index }) as const;
    // The id's live answer, flipped between pulses the way a reload's commit would.
    let answer: FocusResolution;
    // A released source: its rows are gone, so nothing extracts.
    let released: boolean;
    let log: Action[];

    function buildReanchor() {
      log = [];
      released = false;
      const record: Middleware = () => (next) => (action) => {
        log.push(action as Action);
        return next(action);
      };
      const sagaMiddleware = createSagaMiddleware();
      const s = configureStore({
        reducer: rootReducer,
        middleware: (g) => g().concat(record, sagaMiddleware),
      });
      sagaMiddleware.run(watchSelectionRowsSaga);
      sagaMiddleware.setContext({
        selection: {
          extractRow: (ref: SelectionRefBase | null) =>
            released ? null : (ref as SelectionRowBase | null),
          focusIdOf: () => 'sdss-1',
          resolveFocusId: () => answer,
        },
      });
      return s;
    }

    const selectionWrites = () => log.filter((a) => /^selection\/updateSelection/.test(a.type));

    it('a count pulse after a reload rewrites select and focus to the new index', async () => {
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionSelect(at(7)));
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();

      log = [];
      answer = { kind: 'hit', ref: at(42) };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      await flush();
      expect(s.getState()[selectionRoute].select).toEqual(at(42));
      expect(s.getState()[selectionRoute].focus).toEqual(at(42));
      expect(s.getState()[selectionRowsRoute].focus).toEqual(at(42));
      // A re-anchor points at the same galaxy, so the camera must not fly to it.
      const focusWrite = selectionWrites().find(updateSelectionFocus.match);
      expect(focusWrite?.meta.transition).toBe('cut');
    });

    it('a reload that keeps the ref puts no selection write', async () => {
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionSelect(at(7)));
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();

      log = [];
      answer = { kind: 'hit', ref: { ...at(7) } };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      await flush();
      expect(selectionWrites()).toEqual([]);
    });

    it('a hover over an id that turns absent clears', async () => {
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionHover(at(7)));
      await flush();

      answer = { kind: 'absent' };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      await flush();
      expect(s.getState()[selectionRoute].hover).toBeNull();
      expect(s.getState()[selectionRowsRoute].ids.hover).toBeNull();
    });

    it('a slot with a pending request is not re-anchored', async () => {
      // The request resolves on its own pulse; a re-anchor put landing after it would undo the pick.
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();
      s.dispatch(requestFocus({ id: 'sdss-2', transition: 'fly' }));

      log = [];
      answer = { kind: 'hit', ref: at(42) };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      await flush();
      expect(selectionWrites().filter(updateSelectionFocus.match)).toEqual([]);
      expect(s.getState()[selectionRoute].focus).toEqual(at(7));
    });

    it('a same-ref focus write while the source is released keeps the id; the commit re-points by id', async () => {
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();

      released = true;
      answer = { kind: 'pending' };
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();
      expect(s.getState()[selectionRowsRoute].ids.focus?.id).toBe('sdss-1');
      // No row, so nothing publishes the id meanwhile.
      expect(selectFocusId(s.getState())).toBeNull();

      released = false;
      answer = { kind: 'hit', ref: at(42) };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      await flush();
      expect(s.getState()[selectionRoute].focus).toEqual(at(42));
      expect(s.getState()[selectionRowsRoute].focus).toEqual(at(42));
      expect(selectFocusId(s.getState())).toBe('sdss-1');
    });

    it('a request that retires after the re-pointing pulse hands its slot back to the re-anchor', async () => {
      // The request saga retires an absent id on the same pulse, after this handler skipped the slot.
      answer = { kind: 'hit', ref: at(7) };
      const s = buildReanchor();
      s.dispatch(updateSelectionFocus(at(7)));
      await flush();
      s.dispatch(requestFocus({ id: 'sdss-2', transition: 'fly' }));

      answer = { kind: 'hit', ref: at(42) };
      s.dispatch(engineSourceCountReported({ source: 'sdss', count: 100 }));
      s.dispatch(requestRetired({ slot: 'focus' }));
      await flush();
      expect(s.getState()[selectionRoute].focus).toEqual(at(42));
    });
  });
});
