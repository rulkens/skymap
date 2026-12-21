/**
 * The structure Layer's whole runtime: the record store, one marker renderer
 * per slab, and the bulk-catalog slot that feeds the store. Non-null
 * throughout — `create` builds all five before returning, which is what lets
 * the passes read them without a null check.
 */

import type { StructureStore } from '../catalog/@types/StructureStore';
import type { StructureMarkerBatch } from '../markers/@types/StructureMarkerBatch';
import type { StructureMarkerRenderer } from '../markers/@types/StructureMarkerRenderer';
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { StructureCatalogPayload } from '../catalog/@types/StructureCatalogPayload';
import type { CatalogPickCodes } from '../../../@types/engine/selection/CatalogPickCodes';
import type { StructureId } from '../../../@types/data/structure/StructureId';
import type { StructureCatalogReq } from '../catalog/@types/StructureCatalogReq';

export type StructureRuntime = {
  readonly store: StructureStore;
  readonly cosmoRenderer: StructureMarkerRenderer;
  readonly nearRenderer: StructureMarkerRenderer;
  /** The markers each renderer last packed and uploaded: the ring pick reads what the draw wrote, so a draw and its pick share one batch. */
  readonly cosmoBatch: StructureMarkerBatch;
  readonly nearBatch: StructureMarkerBatch;
  /** Category ↔ pick code; the ring stamps, labels and selection row all read it. */
  readonly pickCodes: CatalogPickCodes<StructureId>;
  readonly slot: AssetSlot<StructureCatalogPayload, StructureCatalogReq>;
};
