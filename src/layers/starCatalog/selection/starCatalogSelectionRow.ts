/**
 * starCatalogSelectionRow — one selection kind for all four star catalogs. A
 * seeded pick names its table row (durable id, live position); a survey pick
 * names the catalog record ordinal, stable per bake. The pick draw stamps a
 * pool-absolute index instead, so the renderer maps it both ways and a chunk
 * that is not resident (evicted under a pick, or never loaded) resolves to
 * null. THREE seed tables (famousStar, sun, sStar), never merged — `ref.index`
 * indexes ONE.
 */

import { SOLAR_RADIUS_KM } from '../../../data/bodies/solarRadiusKm';
import { packPickWord } from '../../../data/selectionEncoding';
import { SCALE_UNITS } from '../../../data/scaleUnits';
import { footprintRadiusMpc } from '../../../utils/selection/footprintRadiusMpc';
import { SEEDED_STAR_CATALOGS_BY_SOURCE } from '../seededStars/data/seededStarCatalogsBySource';
import { STAR_FOCUS_PREFIX } from '../../../services/url/starFocusId';
import { encodeStarFocusId } from './utils/encodeStarFocusId';
import { decodeStarFocusId } from './utils/decodeStarFocusId';
import { resolveStarRecord } from './utils/resolveStarRecord';
import { octreeResidency } from '../../../services/octree/octreeResidency';
import { deriveBodyStates } from '../../../services/engine/frame/deriveBodyStates';
import { STAR_CATALOG_SOURCE_ROWS } from '../sources/starCatalogSourceRows';
import { SURFACE_STANDOFF_RADII } from '../../../utils/camera/orbitCamera/clampDistance';
import type { DriverGeometry } from '../../../@types/engine/camera/DriverGeometry';
import type { SelectionKindRow } from '../../../@types/engine/layer/SelectionKindRow';
import type { StarCatalogRuntime } from '../@types/StarCatalogRuntime';
import type { StarCatalogId } from '../@types/StarCatalogId';
import { loadedStarCatalogs } from '../survey/utils/loadedStarCatalogs';
import { starPoolRecordIndex } from '../survey/utils/starPoolRecordIndex';
import { starRecordOrdinal } from '../survey/utils/starRecordOrdinal';
import type { SceneBodyId } from '../../../@types/scene/SceneBodyId';
import type { StarCatalogRef } from './@types/StarCatalogRef';

/** The headline a survey star gets: the bin carries no identity of its own. */
const FIELD_STAR_LABEL = 'Field star';

/**
 * A star is one radius all the way through — the photosphere is hull, ground
 * and footprint at once. A survey star poses from no table (`poseId` null), so
 * the camera never targets or follows it, but it still frames and haloes.
 */
function starDriver(poseId: SceneBodyId | null, radiusM: number): DriverGeometry {
  return {
    poseId,
    boundingRadiusM: radiusM,
    footprintRadiusM: radiusM,
    groundRadiusM: radiusM,
    standoffRadii: SURFACE_STANDOFF_RADII,
  };
}

/** The committed survey catalog of `source`, or null before it lands. */
function catalogOf(runtime: Pick<StarCatalogRuntime, 'renderer'>, source: StarCatalogId) {
  for (const loaded of loadedStarCatalogs(runtime.renderer)) {
    if (loaded.source === source) return loaded.octree;
  }
  return null;
}

export function starCatalogSelectionRow(
  runtime: Pick<StarCatalogRuntime, 'renderer' | 'chunkStreams' | 'pickCodes'>,
): SelectionKindRow<StarCatalogRef> {
  return {
    type: 'starCatalog',
    pickSources: STAR_CATALOG_SOURCE_ROWS.map((entry) => runtime.pickCodes.pickCodeOf(entry.id)),
    resolvePick: (pick) => {
      const source = runtime.pickCodes.catalogOfPickCode(pick.sourceCode);
      if (source === null) return null;
      const index = SEEDED_STAR_CATALOGS_BY_SOURCE.has(source)
        ? pick.localIdx
        : starRecordOrdinal(runtime.renderer, source, pick.localIdx);
      return index === null ? null : { type: 'starCatalog', source, index };
    },
    encodePick: (ref) => {
      const index = SEEDED_STAR_CATALOGS_BY_SOURCE.has(ref.source)
        ? ref.index
        : starPoolRecordIndex(runtime.renderer, ref.source, ref.index);
      return index === null ? null : packPickWord(runtime.pickCodes.pickCodeOf(ref.source), index);
    },
    extractRow: (ref, simDays) => {
      const seededRow = SEEDED_STAR_CATALOGS_BY_SOURCE.get(ref.source);
      if (seededRow) {
        const star = seededRow.stars[ref.index];
        if (!star) return null;
        // The S-stars orbit, so a seeded star's position is the caller's instant,
        // never cached; the famous stars and the Sun are static anchors in it.
        const p = deriveBodyStates(simDays).get(star.id)!.positionMpc;
        const driver = starDriver(star.id, star.surface.datumRadiusM);
        return {
          type: 'starCatalog',
          source: ref.source,
          index: ref.index,
          id: star.id,
          label: star.label,
          positionMpc: [p[0], p[1], p[2]],
          radiusM: star.surface.datumRadiusM,
          radiusMpc: footprintRadiusMpc(driver),
          driver,
        };
      }
      const catalog = catalogOf(runtime, ref.source);
      if (!catalog) return null;
      const record = resolveStarRecord(
        catalog,
        octreeResidency(runtime.chunkStreams, ref.source),
        ref.index,
      );
      if (!record) return null;
      const radiusM = SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M;
      const driver = starDriver(null, radiusM);
      return {
        type: 'starCatalog',
        source: ref.source,
        index: ref.index,
        id: null,
        label: FIELD_STAR_LABEL,
        positionMpc: record.positionMpc,
        radiusM,
        absMag: record.absMag,
        bpRp: record.bpRp,
        radiusMpc: footprintRadiusMpc(driver),
        driver,
      };
    },
    focusId: {
      claims: (id) => id.startsWith(STAR_FOCUS_PREFIX),
      decode: (id) => decodeStarFocusId(id, [...loadedStarCatalogs(runtime.renderer)].length > 0),
      encode: (ref) => encodeStarFocusId(ref),
    },
  };
}
