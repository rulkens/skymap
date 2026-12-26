/**
 * Engine selectors — the single read seam for the RTK engine slice, scoped
 * through `RootState`.
 *
 * One module, not one-file-per-selector: this is the spec's explicit override
 * of the repo's one-function-per-file rule, so the whole engine read surface
 * lives in one place that call sites import from.
 *
 * The shape mirrors the ui selectors' base + leaf pattern:
 *
 *  - `selectEngine` is the private base selector — it lifts the engine slice
 *    out of `RootState` via `state[engineRoute]`, naming the route exactly
 *    once. Every leaf composes through it.
 *  - The leaf selectors are plain composed arrows. These are all primitive or
 *    object-reference reads; `useSelector`'s reference-equality check already
 *    bails out on identical values, so wrapping them in `createSelector` would
 *    add a memo layer that buys nothing.
 *
 * Every selector is `RootState`-scoped so the same function works unchanged on
 * BOTH the React side (`useAppSelector(selectX)`) and the engine side
 * (`selectX(store.getState())`). No react-redux import here — `src/state/` is
 * framework-agnostic.
 */

import { createSelector } from '@reduxjs/toolkit';

import { engineRoute } from '../../store/constants';
import { selectHdrEnabled } from '../settings/selectors';
import type { RootState } from '../../store/types';
import type { CoreEngineSliceState } from '../../@types/store/CoreEngineSliceState';
import type { EngineSliceState } from '../../@types/store/EngineSliceState';
import type { EngineStatus } from '../../@types/engine/EngineStatus';
import type { ScaleInfo } from '../../@types/engine/ScaleInfo';
import type { SourceId } from '../../@types/data/SourceId';
import type { StructureId } from '../../@types/data/structure/StructureId';
import type { LoadProgressState } from '../../@types/loading/LoadProgressState';
import type { ProvenanceCounts } from '../../@types/engine/ProvenanceCounts';
import type { FamousGalaxyMetaEntry } from '../../@types/loading/FamousGalaxyMetaEntry';
import type { StructureSearchEntry } from '../../@types/engine/StructureSearchEntry';
import type { AliasIndexEntry } from '../../@types/engine/AliasIndexEntry';
import type { LayerSearchEntry } from '../../@types/engine/layer/LayerSearchEntry';

const selectEngine = (state: RootState): CoreEngineSliceState => state[engineRoute];

/**
 * The same slice, typed for the BOOT WINDOW: each Layer's facts key is seeded by
 * `createLayers` when the engine bootstraps, so it is absent for the first
 * frames the shell renders. The reducer cannot seed it (that import closes D1's
 * module cycle), so the absence is read here rather than asserted away — and the
 * cast lives here, so `Partial` is the only typed path to a facts key. Exported for
 * a Layer's own `ui/` selectors, whose fact types core must not import.
 */
export const selectEngineFacts = (state: RootState): Partial<EngineSliceState> =>
  selectEngine(state) as Partial<EngineSliceState>;

/** Stable identities for the pre-seed window, so a subscriber sees no spurious change. */
const NO_FAMOUS_META: readonly FamousGalaxyMetaEntry[] = [];
const NO_PROVENANCE: Partial<Record<SourceId, ProvenanceCounts>> = {};
const NO_ALIAS_INDEX: readonly AliasIndexEntry[] = [];
const NO_STRUCTURE_COUNTS: Partial<Record<StructureId, number>> = {};
const NO_STRUCTURE_SEARCH_LIST: readonly StructureSearchEntry[] = [];

export const selectEngineStatus = (state: RootState): EngineStatus => selectEngine(state).status;

export const selectScale = (state: RootState): ScaleInfo => selectEngine(state).scale;

export const selectSourceCounts = (state: RootState): Partial<Record<SourceId, number>> =>
  selectEngine(state).sourceCounts;

/** The structure Layer's counts, on the pre-seed contract of `selectFamousGalaxiesMeta`. */
export const selectStructureCounts = (state: RootState): Partial<Record<StructureId, number>> =>
  selectEngineFacts(state).structure?.counts ?? NO_STRUCTURE_COUNTS;

/**
 * The structure Layer's bulk-slot status; `'idle'` before the seed, as an
 * undemanded slot must not hold a focus deferral.
 */
export const selectStructureBulk = (state: RootState) =>
  selectEngineFacts(state).structure?.bulk ?? 'idle';

/** The galaxyCatalog Layer's published tally (Ruling 12), empty until its first catalog lands. */
export const selectProvenanceCounts = (
  state: RootState,
): Partial<Record<SourceId, ProvenanceCounts>> =>
  selectEngineFacts(state).galaxyCatalog?.provenanceCounts ?? NO_PROVENANCE;

export const selectLoadProgress = (state: RootState): LoadProgressState | null =>
  selectEngine(state).loadProgress;

/**
 * The command palette's structure search index, a structure Layer fact on the
 * same pre-seed contract: the anchors from boot, the bulk catalog once it lands.
 */
export const selectStructureSearchList = (state: RootState): readonly StructureSearchEntry[] =>
  selectEngineFacts(state).structure?.searchList ?? NO_STRUCTURE_SEARCH_LIST;

/**
 * Every Layer's published palette rows, flattened for the ranker. The one
 * `createSelector` here: the flatten mints a new array, which as a plain arrow
 * would re-fire the palette's `useMemo` on every unrelated store write.
 */
export const selectLayerSearchRows = createSelector(
  [(state: RootState) => selectEngine(state).layerSearch],
  (byLayer): readonly LayerSearchEntry[] => Object.values(byLayer).flat(),
);

/**
 * Famous-galaxy metadata sidecar, published as a galaxyCatalog fact (Ruling 6):
 * empty until its asset slot settles, and after a failed fetch. The slot
 * publishes once, so the array identity is stable and a subscriber sees a
 * single change.
 */
export const selectFamousGalaxiesMeta = (state: RootState): readonly FamousGalaxyMetaEntry[] =>
  selectEngineFacts(state).galaxyCatalog?.famousMeta ?? NO_FAMOUS_META;

/**
 * The command palette's PGC alias index (Ruling 1), on the same pre-seed
 * contract as `selectFamousGalaxiesMeta`. Rebuilt by `frame` on every
 * `catalogsVersion` bump, so a tier swap's stale row set never lingers.
 */
export const selectAliasIndex = (state: RootState): readonly AliasIndexEntry[] =>
  selectEngineFacts(state).galaxyCatalog?.aliasIndex ?? NO_ALIAS_INDEX;

/**
 * The selected structure's "N galaxies" figure (Ruling 3), on the same
 * pre-seed contract: `undefined` (boot window) collapses to `null`, the same
 * "not countable yet" value the reconcile itself publishes before a structure
 * is selected.
 */
export const selectStructureMemberCount = (state: RootState): number | null =>
  selectEngineFacts(state).galaxyCatalog?.structureMemberCount ?? null;

/** Why the Debug panel's last star chunk-pool resize failed, or null. */
export const selectStarChunkSlotsError = (state: RootState): string | null =>
  selectEngineFacts(state).starCatalog?.chunkSlotsError ?? null;

/**
 * Live distance (Mpc) from the camera to the focused scene body, or null when no
 * body is focused. A primitive read, so `useSelector`'s reference-equality check
 * bails when the throttled `engineBodyDistanceReported` pub republishes an
 * unchanged distance — the InfoCard live-distance row re-renders only when the
 * number actually moves.
 */
export const selectFocusedBodyDistanceMpc = (state: RootState): number | null =>
  selectEngine(state).focusedBodyDistanceMpc;

/**
 * Live display capability — true when the ACTIVE display currently reports
 * more than SDR range. Updated by `engineHdrCapabilityChanged`, both at boot
 * and on a later `matchMedia` `change` (see `device.ts`'s `watchHdrCapability`),
 * so a monitor swap mid-session is observable, not just the boot snapshot.
 */
export const selectHdrCapable = (state: RootState): boolean => selectEngine(state).hdrCapable;

/**
 * The swap-chain format the store wants now: HDR when the display is capable
 * and the user enabled it, else the platform's preferred SDR format. The
 * engine's stale-rebuild check and the swap-format saga both read this.
 */
export const selectDesiredSwapFormat = (state: RootState): GPUTextureFormat =>
  selectHdrCapable(state) && selectHdrEnabled(state)
    ? 'rgba16float'
    : navigator.gpu.getPreferredCanvasFormat();
