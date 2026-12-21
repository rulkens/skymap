/**
 * createTexturedMeshRenderer — the MVS mesh as an indexed, unlit, opaque pass
 * (shaders/texturedMesh/) that writes depth for the splats to blend against, plus
 * the optional wireframe overlay (shaders/meshWireframe/) — WebGPU has no wireframe
 * fill mode, so the edges are line-list draws over the same positions, one per
 * edge class (manifold, then open) off one fragment module with an override constant.
 *
 * 'cullMode: none' is deliberate: MVS triangle winding is not guaranteed
 * consistent, so backface culling drops real surface at random.
 */
import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import type { SceneDisplay } from '../../@types/SceneDisplay';
import type { MeshGpuAsset } from './renderResources';
import {
  MESH_ASSET_LAYOUT,
  meshWireframePipeline,
  texturedMeshPipeline,
} from './texturedMeshPipelines';

export type TexturedMeshRenderer = {
  draw(pass: GPURenderPassEncoder, assets: readonly MeshGpuAsset[], display: SceneDisplay): void;
};

export async function createTexturedMeshRenderer(
  gpu: GpuContext,
  targetFormat: GPUTextureFormat,
): Promise<TexturedMeshRenderer> {
  const { device } = gpu;
  const sampler = device.createSampler({
    label: 'scene-textured-mesh-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'clamp-to-edge',
    addressModeV: 'clamp-to-edge',
  });

  const pipeline = await renderPipeline(device, texturedMeshPipeline(targetFormat));
  const manifoldWireframePipeline = await renderPipeline(
    device,
    meshWireframePipeline(0, targetFormat),
  );
  const openWireframePipeline = await renderPipeline(
    device,
    meshWireframePipeline(1, targetFormat),
  );

  // Keyed by the mask buffer, not the asset: `writeMeshMask` swaps the buffer to grow it, and
  // the swap must rebuild the group. One mask per asset, so the key is still one-to-one.
  const bindGroups = new WeakMap<GPUBuffer, GPUBindGroup>();

  function bindGroupFor(asset: MeshGpuAsset): GPUBindGroup {
    const cached = bindGroups.get(asset.mask);
    if (cached) return cached;
    const bindGroup = device.createBindGroup({
      label: 'scene-textured-mesh-asset',
      layout: bindGroupLayout(device, MESH_ASSET_LAYOUT),
      entries: [
        { binding: 0, resource: asset.texture.createView() },
        { binding: 1, resource: sampler },
        { binding: 2, resource: { buffer: asset.mask } },
      ],
    });
    bindGroups.set(asset.mask, bindGroup);
    return bindGroup;
  }

  return {
    draw(pass, assets, display): void {
      pass.setPipeline(pipeline);
      for (const asset of assets) {
        pass.setBindGroup(1, bindGroupFor(asset));
        pass.setVertexBuffer(0, asset.positions);
        pass.setVertexBuffer(1, asset.uvs);
        pass.setIndexBuffer(asset.indices, 'uint32');
        pass.drawIndexed(asset.indexCount);
      }
      if (!display.mesh.wireframe) return;
      pass.setPipeline(manifoldWireframePipeline);
      for (const asset of assets) {
        pass.setVertexBuffer(0, asset.positions);
        pass.setIndexBuffer(asset.manifoldEdges, 'uint32');
        pass.drawIndexed(asset.manifoldEdgeIndexCount);
      }
      // Second, so a vertex shared with a manifold edge resolves orange.
      pass.setPipeline(openWireframePipeline);
      for (const asset of assets) {
        pass.setVertexBuffer(0, asset.positions);
        pass.setIndexBuffer(asset.openEdges, 'uint32');
        pass.drawIndexed(asset.openEdgeIndexCount);
      }
    },
  };
}
