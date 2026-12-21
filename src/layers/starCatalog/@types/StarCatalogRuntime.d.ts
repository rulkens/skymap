import type { StarCatalogId } from './StarCatalogId';
import type { Octree } from '../../../@types/octree/Octree';
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { StarCatalogReq } from '../survey/@types/StarCatalogReq';
import type { FamousStarsPayload } from '../card/@types/FamousStarsPayload';
import type { StarSurveyLedger } from '../survey/@types/StarSurveyLedger';
import type { StarCatalogRenderer } from '../survey/@types/StarCatalogRenderer';
import type { StarCatalogPickRenderer } from '../survey/@types/StarCatalogPickRenderer';
import type { StarRenderer } from '../resolvedStars/@types/StarRenderer';
import type { StarPointRenderer } from '../seededStars/@types/StarPointRenderer';
import type { ExtinctionRenderer } from '../../../services/gpu/renderers/extinction/@types/ExtinctionRenderer';
import type { UpsampleRenderer } from '../../../@types/rendering/UpsampleRenderer';
import type { StarCatalogFacts } from './StarCatalogFacts';
import type { OctreeChunkStream } from '../../../@types/octree/OctreeChunkStream';
import type { OctreePoolHost } from '../../../@types/octree/OctreePoolHost';
import type { StarColumns } from '../survey/@types/StarColumns';
import type { StarCutFrame } from '../octreeCut/@types/StarCutFrame';
import type { CatalogPickCodes } from '../../../@types/engine/selection/CatalogPickCodes';

/**
 * The star family's whole runtime: renderers, survey/famous slots and the shared
 * upsample handle. Non-null throughout: `create` builds each before returning.
 */
export type StarCatalogRuntime = {
  /** One slot per survey source. */
  readonly catalogs: ReadonlyMap<StarCatalogId, AssetSlot<Octree<StarColumns>, StarCatalogReq>>;
  /** A source's chunk stream while its committed index names chunks; the slot's commit fills it and release clears it. */
  readonly chunkStreams: Map<StarCatalogId, OctreeChunkStream<StarColumns>>;
  readonly famousStarsMeta: AssetSlot<FamousStarsPayload, void>;
  /** Catalog ↔ pick code; every pick word this Layer stamps or decodes goes through it. */
  readonly pickCodes: CatalogPickCodes<StarCatalogId>;
  readonly renderer: StarCatalogRenderer;
  /** The survey catalogs' CPU ledger (octree, slots, held chunks, cut fade clocks); their buffers are `renderer`'s. */
  readonly surveys: StarSurveyLedger;
  /** The frame's one cut: written by the planner, read by the `star-cut` row and every draw. */
  readonly frameCut: StarCutFrame;
  readonly pickRenderer: StarCatalogPickRenderer;
  readonly starRenderer: StarRenderer; // spheres (starSpheresPass, fieldStarSpherePass)
  readonly starPointRenderer: StarPointRenderer; // starPointsPass
  readonly aggregateUpsample: UpsampleRenderer;
  /** The dust's extinction row for the survey and seeded star pipelines. */
  readonly extinction: ExtinctionRenderer;
  /** Read by `resizeStarPools` (via `frame.ts`) to re-install pools; the slots hold the same object. */
  readonly poolHost: OctreePoolHost<StarColumns>;
  readonly publish: (patch: Partial<StarCatalogFacts>) => void;
};
