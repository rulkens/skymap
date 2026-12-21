import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { StarCatalogFacts } from './@types/StarCatalogFacts';
import type { StarCatalogRuntime } from './@types/StarCatalogRuntime';
import type { OctreeChunkStream } from '../../@types/octree/OctreeChunkStream';
import type { StarCatalogId } from './@types/StarCatalogId';

import { HDR_TARGET_FORMAT, FOREGROUND_DEPTH_FORMAT } from '../../data/renderTargetFormats';
import { SLAB_REVERSED_Z, NEAR0 } from '../../services/engine/frame/slabs';
import { SEEDED_STAR_CATALOGS } from './seededStars/data/seededStarCatalogs';

import { createStarCatalogRenderer } from './survey/render/starCatalogRenderer';
import { createStarCatalogPickRenderer } from './survey/render/starCatalogPickRenderer';
import { createStarRenderer } from './resolvedStars/render/starRenderer';
import { createStarPointRenderer } from './seededStars/render/starPointRenderer';
import { createExtinctionRenderer } from '../../services/gpu/renderers/extinction/render/extinctionRenderer';
import { createStarAggregateUpsampleRenderer } from './survey/render/starAggregateUpsampleRenderer';
import type { OctreePoolHost } from '../../@types/octree/OctreePoolHost';
import { uploadStarCatalog } from './survey/utils/uploadStarCatalog';
import { releaseStarCatalog } from './survey/utils/releaseStarCatalog';
import { uploadStarChunk } from './survey/utils/uploadStarChunk';
import { evictStarChunk } from './survey/utils/evictStarChunk';
import { createStarCatalogSlot } from './survey/load/starCatalogSlot';
import { createFamousStarsMetaSlot } from './card/load/famousStarsMetaSlot';
import { STAR_CATALOG_SOURCE_ROWS } from './sources/starCatalogSourceRows';
import { catalogPickCodes } from '../../utils/picking/catalogPickCodes';
import type { StarColumns } from './survey/@types/StarColumns';
import type { StarSurveyLedger } from './survey/@types/StarSurveyLedger';

/**
 * the star family's whole construction, in dependency order: the
 * four renderers, the survey
 * slots, and the famous-star meta sidecar. The three seeded catalogs' counts
 * are the first yields of `starCatalogSourceCounts`, not a call from here.
 */
export async function create(deps: LayerCoreDeps<StarCatalogFacts>): Promise<StarCatalogRuntime> {
  // `star-<id>` splits seeded from survey on the all-digits test
  // (`decodeStarFocusId`), so an all-digits seed id would silently deep-link to
  // a Gaia bin index instead of the star it names.
  for (const stars of Object.values(SEEDED_STAR_CATALOGS)) {
    for (const star of stars) {
      if (/^\d+$/.test(star.id)) {
        throw new Error(
          `starCatalog: seed id "${star.id}" is all digits, which a star- link reads as a survey index`,
        );
      }
    }
  }

  const device = deps.ctx.device;
  const pickCodes = catalogPickCodes(STAR_CATALOG_SOURCE_ROWS, deps.pickCode);

  const extinction = createExtinctionRenderer(device, 'starCatalog');
  const renderer = createStarCatalogRenderer(device, { targetFormat: HDR_TARGET_FORMAT });
  const starRenderer = createStarRenderer(device, {
    targetFormat: HDR_TARGET_FORMAT,
    depthFormat: FOREGROUND_DEPTH_FORMAT,
    reversedZ: SLAB_REVERSED_Z[NEAR0]!,
  });
  const starPointRenderer = createStarPointRenderer(device, { targetFormat: HDR_TARGET_FORMAT });
  const aggregateUpsample = createStarAggregateUpsampleRenderer(device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const pickRenderer = createStarCatalogPickRenderer(device, {
    reversedZ: SLAB_REVERSED_Z[NEAR0]!,
  });

  const surveys: StarSurveyLedger = new Map();
  const chunkStreams = new Map<StarCatalogId, OctreeChunkStream<StarColumns>>();
  const poolHost: OctreePoolHost<StarColumns> = {
    renderer: {
      // Methods on the host type, so the narrower source id is accepted here.
      upload: (source: StarCatalogId, octree, slots) =>
        uploadStarCatalog(renderer, surveys, source, octree, slots),
      uploadChunk: (source: StarCatalogId, slot, chunk, hostSlot) =>
        uploadStarChunk(renderer, surveys, source, slot, chunk, hostSlot),
      evictChunk: (source: StarCatalogId, slot, hostSlot) =>
        evictStarChunk(renderer, surveys, source, slot, hostSlot),
      release: (source: StarCatalogId) => releaseStarCatalog(renderer, surveys, source),
    },
    chunkStreams,
    requestRender: deps.requestRender,
  };
  const catalogs = new Map(
    STAR_CATALOG_SOURCE_ROWS.filter((entry) => entry.binBaseName !== null).map(
      (entry) =>
        [
          entry.id,
          createStarCatalogSlot(
            entry.id,
            poolHost,
            () => deps.settings().starCatalogs.chunkSlotsOverride,
          ),
        ] as const,
    ),
  );

  const famousStarsMeta = createFamousStarsMetaSlot(deps);

  return {
    catalogs,
    chunkStreams,
    famousStarsMeta,
    pickCodes,
    renderer,
    surveys,
    frameCut: { inputs: null, recut: true, captured: false },
    pickRenderer,
    starRenderer,
    starPointRenderer,
    aggregateUpsample,
    extinction,
    poolHost,
    publish: deps.publish,
  };
}
