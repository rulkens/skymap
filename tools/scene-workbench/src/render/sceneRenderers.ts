/**
 * Tag + table dispatch (`simplicity.md` §7) for the viewport's renderers: a new
 * asset kind is a row here plus an entry in `SCENE_DRAW_ORDER`, not another
 * renderer handle and draw call in the frame driver.
 *
 * The order is the blend contract — opaque kinds write depth first, splats
 * blend over that depth last and never write it.
 */
import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { CameraProjection } from '../../@types/CameraProjection';
import type { SceneDisplay } from '../../@types/SceneDisplay';
import { ready } from '../../../../src/services/gpu/ready';
import { drawLidarPoints } from './draw/drawLidarPoints';
import { drawSplats } from './draw/drawSplats';
import { drawTexturedMesh } from './draw/drawTexturedMesh';
import { createLidarPointRenderer } from './lidarPointRenderer';
import type { GpuAsset, RenderResources } from './renderResources';
import { createSplatRenderer } from './splatRenderer';
import { createTexturedMeshRenderer } from './texturedMeshRenderer';

export const SCENE_DRAW_ORDER: readonly GpuAsset['kind'][] = [
  'pointCloud',
  'mesh',
  'gaussianSplat',
];

export type SceneRenderers = {
  draw(
    pass: GPURenderPassEncoder,
    resources: RenderResources,
    hiddenAssetIds: readonly string[],
    display: SceneDisplay,
    projection: CameraProjection['kind'],
  ): void;
};

// Rows take the same `SceneDisplay` whether or not they read from it, so the
// dispatch below stays a uniform table — a per-kind knob argument would make
// it special-case the one row that needs one.
type KindRenderers = {
  readonly [K in GpuAsset['kind']]: {
    draw(
      pass: GPURenderPassEncoder,
      assets: readonly Extract<GpuAsset, { kind: K }>[],
      display: SceneDisplay,
    ): void;
  };
};

function visibleAssetsOfKind<K extends GpuAsset['kind']>(
  resources: RenderResources,
  kind: K,
  hiddenAssetIds: readonly string[],
): Extract<GpuAsset, { kind: K }>[] {
  const drawn: Extract<GpuAsset, { kind: K }>[] = [];
  for (const [id, asset] of resources.gpuAssets) {
    if (asset.kind === kind && !hiddenAssetIds.includes(id)) {
      drawn.push(asset as Extract<GpuAsset, { kind: K }>);
    }
  }
  return drawn;
}

export function createSceneRenderers(
  gpu: GpuContext,
  targetFormat: GPUTextureFormat,
): SceneRenderers {
  const { device } = gpu;
  const target = { targetFormat };
  const lidar = createLidarPointRenderer(device, target);
  const mesh = createTexturedMeshRenderer(device, target);
  const splats = createSplatRenderer(device, target);
  // A row skips its frame until its pipelines have compiled; `ready` starts the compile on first ask.
  const renderers: KindRenderers = {
    pointCloud: {
      draw(pass, assets) {
        const r = ready(device, lidar);
        if (r) drawLidarPoints(pass, r, assets);
      },
    },
    mesh: {
      draw(pass, assets, display) {
        const r = ready(device, mesh);
        if (r) drawTexturedMesh(pass, r, assets, display);
      },
    },
    gaussianSplat: {
      draw(pass, assets) {
        const r = ready(device, splats);
        if (r) drawSplats(pass, r, assets);
      },
    },
  };

  return {
    draw(pass, resources, hiddenAssetIds, display, projection): void {
      for (const kind of SCENE_DRAW_ORDER) {
        // splat/vertex.wesl scales each splat by its view-space depth, which orthographic lacks.
        if (kind === 'gaussianSplat' && projection === 'orthographic') continue;
        // TS can't correlate the key with the row it selects; the table's own
        // type is what proves each row only ever draws its own kind's assets.
        const row = renderers[kind] as {
          draw(
            pass: GPURenderPassEncoder,
            assets: readonly GpuAsset[],
            display: SceneDisplay,
          ): void;
        };
        row.draw(pass, visibleAssetsOfKind(resources, kind, hiddenAssetIds), display);
      }
    },
  };
}
