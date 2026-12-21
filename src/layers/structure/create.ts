/**
 * create — the store, one marker renderer per slab, then the bulk slot and the
 * projection that fills the store from it. The renderers come first so a
 * throwing constructor leaves nothing published. The anchors land
 * synchronously in the projection, so the selection row resolves a featured
 * structure from boot.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { StructureFacts } from './@types/StructureFacts';
import type { StructureRuntime } from './@types/StructureRuntime';

import { COSMO, NEAR0 } from '../../services/engine/frame/slabs';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { STRUCTURE_IDS_BY_SCALE } from '../../data/structure/structureIdsByScale';
import { createStructureStore } from './catalog/load/createStructureStore';
import { createStructureMarkerRenderer } from './markers/render/structureMarkerRenderer';
import { catalogPickCodes } from '../../utils/picking/catalogPickCodes';
import { STRUCTURE_IDS } from '../../data/structure/structureIds';
import { createStructureCatalogSlot } from './catalog/load/structureCatalogSlot';
import { wireStructureProjection } from './catalog/load/wireStructureProjection';

export async function create(deps: LayerCoreDeps<StructureFacts>): Promise<StructureRuntime> {
  const store = createStructureStore();
  const pickCodes = catalogPickCodes(
    STRUCTURE_IDS.map((id) => ({ id })),
    deps.pickCode,
  );
  // Each has its own uniform + instance buffers: both marker passes record into one
  // encoder, so a shared uniform would hand both draws the last-written matrix.
  const [cosmoRenderer, nearRenderer] = await Promise.all([
    createStructureMarkerRenderer(
      deps.ctx,
      HDR_TARGET_FORMAT,
      COSMO,
      STRUCTURE_IDS_BY_SCALE.cosmic,
      pickCodes.pickCodeOf,
    ),
    createStructureMarkerRenderer(
      deps.ctx,
      HDR_TARGET_FORMAT,
      NEAR0,
      STRUCTURE_IDS_BY_SCALE.milkyWay,
      pickCodes.pickCodeOf,
    ),
  ]);
  const slot = createStructureCatalogSlot();
  wireStructureProjection({ store, slot }, deps.publish);
  return { store, cosmoRenderer, nearRenderer, pickCodes, slot };
}
