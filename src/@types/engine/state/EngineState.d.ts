/**
 * EngineState — every mutable runtime value the engine owns, grouped by
 * concern. Shape only, no behaviour: the factory lives in `engine.ts`'s closure
 * (it needs the device / canvas / callbacks), and initial values come from
 * `data/defaults.ts`. Fields are mutated IN PLACE — per-frame writes and the
 * handle setters run inside the rAF loop, where an immutable spread would
 * allocate two objects per slider drag.
 */

import type { Task } from 'redux-saga';
import type { Tier } from '../../../../packages/shared/src/@types/data/Tier';
import type { ViewRigKey } from '../frame/ViewRigKey';
import type { EngineSettingsState } from '../../settings/EngineSettingsState';
import type { EnginePickingState } from './EnginePickingState';
import type { EngineGpuHandles } from '../handles/EngineGpuHandles';
import type { EngineSubsystemHandles } from '../handles/EngineSubsystemHandles';
import type { CameraRuntime } from './CameraRuntime';
import type { CubemapCaptureRuntimes } from './CubemapCaptureRuntimes';
import type { SelectionState } from '../../store/SelectionState';
import type { SelectionRowsState } from '../../store/SelectionRowsState';
import type { LayerInstance } from '../layer/LayerInstance';
import type { ContentPass } from '../frame/ContentPass';
import type { ContentCompute } from '../frame/ContentCompute';
import type { FrameContentPlanner } from '../frame/FrameContentPlanner';
import type { AssetKey } from '../../loading/AssetKey';
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { AssetWiringRow } from '../../loading/AssetWiringRow';
import type { SlabRow } from '../frame/SlabRow';
import type { VisibilityEntry } from '../layer/VisibilityEntry';
import type { VisibilityGates } from './VisibilityGates';
import type { SelectionKindRow } from '../layer/SelectionKindRow';
import type { TrailGeometryUpload } from '../../../services/gpu/renderers/bodies/@types/TrailGeometryUpload';
import type { MeshShadowLedger } from '../../rendering/MeshShadowLedger';
import type { PickCodeAllocator } from '../selection/PickCodeAllocator';
import type { Label3DProducer } from '../subsystems/Label3DProducer';
import type { TerrainHeightAtLookup } from '../../camera/terrain/TerrainHeightAtLookup';
import type { TerrainHorizonLookup } from '../../camera/terrain/TerrainHorizonLookup';
import type { GatedTrailGroup } from '../frame/GatedTrailGroup';
import type { OrbitTrailGroup } from '../layer/OrbitTrailGroup';
import type { SampledTrailGroup } from '../layer/SampledTrailGroup';
import type { RenderTargetSpec } from '../frame/RenderTargetSpec';
import type { PerViewPlanMemory } from '../frame/PerViewPlanMemory';
import type { StillAnchor } from '../frame/StillAnchor';
import type { UiState } from '../../ui/UiState';

export type EngineState = {
  settings: EngineSettingsState;
  /** A getter onto `store.getState().tier` — no engine-side mirror to drift. */
  tier: Tier;
  /** Which `ViewRig` (`VIEW_RIGS`) `renderFrame` walks this frame. Seeded `'mono'`. */
  viewRig: ViewRigKey;
  /** Frames rendered; `renderFrame` adds 1 first thing. Seeds the film grain and the volume
   *  jitter, and paces the star planner's chunk plans and LRU clock. */
  frameIndex: number;
  /** Last rendered frame's per-view planner values. `renderFrame` is its only writer. Empty before
   *  the first frame. Engine-private: `PassState` omits it, so no pass or planner sees it. */
  perViewPlanMemory: PerViewPlanMemory;
  /** Each view id's `StillAnchor`; `runFrame` is its only reader and writer. */
  previousViews: ReadonlyMap<string, StillAnchor>;
  /** A getter onto `store.getState().selection`; the pick path dispatches the writes. */
  selection: SelectionState;
  /** A getter onto `store.getState().selectionRows` — the saga-reconciled display rows. */
  selectionRows: SelectionRowsState;
  /** A getter onto `store.getState().ui`, the same shape as `selection` above. */
  ui: UiState;
  picking: EnginePickingState;
  gpu: EngineGpuHandles;
  subsystems: EngineSubsystemHandles;
  /** A getter onto `selectDesiredSwapFormat(store.getState())`; `applySwapFormat` drops a
   *  finished build whose format the store no longer wants. */
  readonly desiredSwapFormat: GPUTextureFormat;
  /** True once `wireInput` seeded the first real camera pose. The gate every
   * pre-bootstrap bail reads; there is no boot camera object to read from. */
  booted: boolean;
  /** Whether the last frame had a fade or label animation running; `isSceneSettled` reads it. */
  fadesAnimating: boolean;
  /** Whether a Layer planner voted `loading` last frame; `isSceneSettled` reads it. */
  layersLoading: boolean;
  /** Whether last frame skipped a row, composite or bloom step for a pipeline still compiling; `isSceneSettled` reads it. */
  pipelinesPending: boolean;
  /** The largest `drawPxPerRad` over last frame's views; size-gated demand reads it. 0 before the first view. */
  drawPxPerRad: number;
  /** Seeded with placeholders in `engine.ts`, filled by `wireInput`'s bootstrap seed. */
  cameraRuntime: CameraRuntime;
  /** Per-`APP_CUBEMAP_CAPTURE_REGISTRY`-row bake bookkeeping, written by `scheduleSkyCaptures` / `scheduleProbeCapture`, read by each sky row's `allocateWhen`. */
  cubemapCaptures: CubemapCaptureRuntimes;
  /** Bumped per galaxy-catalog commit (`wireGalaxyCatalogSourceSlot` is the sole writer); `scheduleSkyCaptures`' re-bake key. */
  contentVersion: number;
  /** Bound by `createLayers` in composition order; `destroy()` tears them down in REVERSE, before any core teardown they depend on. */
  layers: readonly LayerInstance[];
  /** Forked per Layer `sagas`; `destroy()` cancels them BEFORE `layers`, so a re-`createEngine` on the same store never doubles watchers. */
  layerSagaTasks: readonly Task[];
  /**
   * Composed once by `createLayers` (core's constants, then each Layer's). Runtime readers
   * walk these, not `CONTENT_PASSES` / `CORE_COMPUTES` (core's halves only).
   */
  passes: readonly ContentPass[];
  /** `executeFrame` resolves a `'compute'` step's name here; an absent name drops rather than throws. */
  computes: readonly ContentCompute[];
  /** `runPlanSteps` resolves a `'plan'` step's name here; unlike `computes`, a `plan` line naming nothing throws. */
  planners: readonly FrameContentPlanner<unknown>[];
  /** Companion-expanded fold over every Layer's asset rows. */
  assetRows: readonly AssetWiringRow[];
  /** `deriveFrameContext` folds the band-open ones in beside core's own hostless-mesh-body rows. */
  slabRows: readonly SlabRow[];
  /** The entries the fade targets are seeded, recomputed and resolved from. */
  visibilityEntries: readonly VisibilityEntry[];
  /** The slot behind every gated fade identity, collected once by `wireSlots`. */
  visibilityGates: VisibilityGates;
  /** Each asset row's slot, indexed by key. */
  slotsByKey: ReadonlyMap<AssetKey, AssetSlot<unknown, unknown>>;
  label3DProducers: readonly Label3DProducer[];
  /** Every Layer's `guides.orbitTrails` group, each with its fade bound. */
  orbitTrailGroups: readonly GatedTrailGroup<OrbitTrailGroup>[];
  /** Every Layer's `guides.sampledTrails` group, each with its fade bound. */
  sampledTrailGroups: readonly GatedTrailGroup<SampledTrailGroup>[];
  /** `datumOnlyTerrainHeight` until `createLayers` folds every Layer's `terrain`. */
  terrainHeightAt: TerrainHeightAtLookup;
  /** `noTerrainHorizon` until `createLayers` folds the same provider; read by `drawMeshBodiesOnRow`. */
  terrainHorizonAt: TerrainHorizonLookup;
  /** Which mesh bodies hold a layer of the sun-shadow array, and which are drawn this frame; `encodeMeshShadows` writes it, the draws read it. */
  meshShadows: MeshShadowLedger;
  /** What `uploadTrailGeometry` last put in the sampled-trail buffer, so an unchanged track set is not uploaded again. */
  sampledTrailUpload: { last: TrailGeometryUpload | null };
  /** The composed resolver's dispatch table; NOT the saga display cache `selectionRows` above. */
  selectionKindRows: readonly SelectionKindRow[];
  /** The engine's pick-code allocator; `createLayers` builds it, the debug overlay reads `codeIfAsked`. */
  pickCodes: PickCodeAllocator | null;
  /** Seeded by `createEngine` because the `renderTargets` GPU-handle row runs before `createLayers`. */
  readonly layerTargets: readonly (readonly RenderTargetSpec[])[];
};
