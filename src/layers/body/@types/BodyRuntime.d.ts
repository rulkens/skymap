import type { EarthRenderer } from '../earth/@types/EarthRenderer';
import type { SurfaceTileRenderer } from '../surfaceTiles/patch/@types/SurfaceTileRenderer';
import type { TerrainPickCursor } from '../terrainPick/@types/TerrainPickCursor';
import type { TerrainPickMarkerRenderer } from '../terrainPick/@types/TerrainPickMarkerRenderer';
import type { TexturedBodyRenderer } from '../spheres/@types/TexturedBodyRenderer';
import type { PlanetRenderer } from '../spheres/@types/PlanetRenderer';
import type { RingRenderer } from '../rings/@types/RingRenderer';
import type { CloudShellRenderer } from '../clouds/@types/CloudShellRenderer';
import type { AtmosphereRenderer } from '../atmosphere/@types/AtmosphereRenderer';
import type { StarPointRenderer } from '../../../services/gpu/renderers/starPoints/@types/StarPointRenderer';
import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { BodyTextureReq } from '../textures/@types/BodyTextureReq';
import type { BodyTextureSlotKey } from './BodyTextureSlotKey';
import type { SurfaceTileStream } from '../surfaceTiles/stream/@types/SurfaceTileStream';
import type { SurfaceTilePlan } from '../surfaceTiles/plan/@types/SurfaceTilePlan';
import type { CubeSphereMesh } from '../../../@types/math/CubeSphereMesh';
import type { BodyFacts } from './BodyFacts';
import type { TrailingThrottle } from '../../../@types/utils/TrailingThrottle';
import type { CatalogPickCodes } from '../../../@types/engine/selection/CatalogPickCodes';
import type { BodySourceId } from '../../../@types/data/body/BodySourceId';
import type { MeshBodiesSink } from '../../../@types/engine/layer/MeshBodiesSink';

/** The Layer's whole runtime. Non-null: `create` builds it before returning. */
export type BodyRuntime = {
  readonly earthRenderer: EarthRenderer;
  readonly surfaceTileRenderer: SurfaceTileRenderer;
  readonly terrainPickMarkerRenderer: TerrainPickMarkerRenderer;
  readonly terrainPickCursor: TerrainPickCursor;
  readonly texturedBodyRenderer: TexturedBodyRenderer;
  readonly planetRenderer: PlanetRenderer;
  readonly ringRenderer: RingRenderer;
  readonly cloudShellRenderer: CloudShellRenderer;
  /** Every atmosphere pipeline and every body's LUTs: shell, sky-view, aerial perspective, probes. */
  readonly atmosphereRenderer: AtmosphereRenderer;
  readonly bodyGlintRenderer: StarPointRenderer;
  /** One slot per `(bodyId, kind)` map; their commits write the renderers above. */
  readonly textureSlots: ReadonlyMap<BodyTextureSlotKey, AssetSlot<ImageBitmap, BodyTextureReq>>;
  /** Earth's cube-sphere, built off-thread; its commit fills `earthRenderer`'s empty mesh. */
  readonly earthMeshSlot: AssetSlot<CubeSphereMesh, void>;
  /** The all-bodies placeholder atlas, seeding every textured body before its own map lands. */
  readonly atlasSlot: AssetSlot<ImageBitmap, void>;
  /** The stream owns residency; `plan` is the last planned frame's, written only by
   * `surfaceTilePlanner` and read by the passes, capture faces and the terrain seam. */
  readonly surfaceTiles: { readonly stream: SurfaceTileStream; plan: SurfaceTilePlan };
  /** Row ↔ pick code; every pick word this Layer stamps or decodes goes through it. */
  readonly pickCodes: CatalogPickCodes<BodySourceId>;
  readonly publish: (patch: Partial<BodyFacts>) => void;
  readonly debugPanelOpen: () => boolean;
  /** The `terrain-no-shadows` debug overlay, read at call time. */
  readonly noTerrainShadows: () => boolean;
  readonly readoutGate: TrailingThrottle;
  /** Core's one mesh renderer, which this Layer's mesh slots commit to. */
  readonly meshBodies: MeshBodiesSink;
};
