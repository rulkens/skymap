/**
 * createSplatRenderer — Gaussian splats as covariance-projected quads
 * (shaders/splat/), one instance per LIVE `order` entry — `drawCount`, which the
 * depth sort shortens to the clip box's survivors — blended back-to-front over
 * the depth the lidar pass already wrote (depth-tested, never depth-writing).
 */
import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import type { SplatGpuAsset } from './renderResources';
import { SPLAT_ASSET_LAYOUTS, splatPipeline } from './splatPipelines';

const VERTICES_PER_SPLAT = 6; // splat/vertex.wesl's two-triangle quad

export type SplatRenderer = {
  draw(pass: GPURenderPassEncoder, assets: readonly SplatGpuAsset[]): void;
};

export async function createSplatRenderer(
  gpu: GpuContext,
  targetFormat: GPUTextureFormat,
): Promise<SplatRenderer> {
  const { device } = gpu;
  const pipelines = {
    0: await renderPipeline(device, splatPipeline(0, targetFormat)),
    1: await renderPipeline(device, splatPipeline(1, targetFormat)),
  } as const;

  // Bind groups only hold references: the asset's dispose() destroys the
  // buffers and the entry becomes unreachable with the asset.
  const bindGroups = new WeakMap<SplatGpuAsset, GPUBindGroup>();

  function bindGroupFor(asset: SplatGpuAsset): GPUBindGroup {
    const cached = bindGroups.get(asset);
    if (cached) return cached;
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer: asset.data } }];
    if (asset.shDegree === 1) {
      if (asset.sh1 === null) {
        throw new Error('splatRenderer: shDegree 1 asset has no sh1 buffer');
      }
      entries.push({ binding: 1, resource: { buffer: asset.sh1 } });
    }
    const bindGroup = device.createBindGroup({
      label: `scene-splat-asset-deg${asset.shDegree}`,
      layout: bindGroupLayout(device, SPLAT_ASSET_LAYOUTS[asset.shDegree]),
      entries,
    });
    bindGroups.set(asset, bindGroup);
    return bindGroup;
  }

  function draw(pass: GPURenderPassEncoder, assets: readonly SplatGpuAsset[]): void {
    for (const asset of assets) {
      pass.setPipeline(pipelines[asset.shDegree]);
      pass.setBindGroup(1, bindGroupFor(asset));
      pass.setVertexBuffer(0, asset.order);
      pass.draw(VERTICES_PER_SPLAT, asset.drawCount);
    }
  }

  return { draw };
}
