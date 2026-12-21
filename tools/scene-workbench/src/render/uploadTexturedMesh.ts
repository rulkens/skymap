import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { TexturedMeshGeometry } from '../../../scene-recon/pack/packMeshGlb';
import { meshEdgeIndices } from './meshEdgeIndices';
import { packMaskPolygon } from './packMaskPolygon';
import type { MeshGpuAsset } from './renderResources';
import { gpuBuffer } from '../../../../src/services/gpu/resources/gpuBuffer';
import { textureSpec } from '../../../../src/services/gpu/resources/textureSpec';
import { createTextureResource } from '../../../../src/services/gpu/resources/createTextureResource';

/**
 * Uploads the `mesh.glb` subset as the two vertex buffers, index buffer and
 * atlas the mesh pipeline binds. `flipY: false` is the landmine: glTF's uv
 * origin is the image's top-left, as WebGPU's is — the inverse of the
 * whole-globe uploads `docs/RENDERER.md` describes, and flipping here would
 * smear the atlas rather than fail.
 */
export function uploadTexturedMesh(
  gpu: GpuContext,
  geometry: TexturedMeshGeometry,
  image: ImageBitmap,
): MeshGpuAsset {
  const { device } = gpu;
  const indexCount = geometry.indices.length;

  const uploadBuffer = (
    source: Float32Array | Uint32Array,
    usage: GPUBufferUsageFlags,
    name: string,
  ): GPUBuffer => {
    // A closed mesh has an empty open-edge class, and WebGPU rejects a zero-size buffer; a 4-byte
    // stub keeps the draw path branch-free (drawIndexed(0) is valid and draws nothing).
    const buffer = gpuBuffer(
      device,
      `scene-workbench-mesh-${name}`,
      usage | GPUBufferUsage.COPY_DST,
      Math.max(source.byteLength, 4),
    );
    device.queue.writeBuffer(buffer, 0, source);
    return buffer;
  };

  const positions = uploadBuffer(geometry.positions, GPUBufferUsage.VERTEX, 'positions');
  const uvs = uploadBuffer(geometry.uvs, GPUBufferUsage.VERTEX, 'uvs');
  const indices = uploadBuffer(geometry.indices, GPUBufferUsage.INDEX, 'indices');
  const edgeIndices = meshEdgeIndices(geometry.indices);
  const manifoldEdges = uploadBuffer(edgeIndices.manifold, GPUBufferUsage.INDEX, 'manifold-edges');
  const openEdges = uploadBuffer(edgeIndices.open, GPUBufferUsage.INDEX, 'open-edges');

  const texture = createTextureResource(
    device,
    textureSpec({
      size: [image.width, image.height],
      format: 'rgba8unorm',
      // RENDER_ATTACHMENT looks surplus on a sampled-only texture; WebGPU
      // validates copyExternalImageToTexture destinations for it.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    }),
    `sceneWorkbench.meshAtlas[${image.width}x${image.height}]`,
  );
  device.queue.copyExternalImageToTexture({ source: image, flipY: false }, { texture }, [
    image.width,
    image.height,
  ]);

  // Sized from `packMaskPolygon`'s own layout; its `count = 0` buffer is this pipeline's unmasked state.
  const mask = gpuBuffer(
    device,
    'scene-workbench-mesh-mask',
    GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    packMaskPolygon(null).byteLength,
  ); // zero-filled: count 0, no mask

  const asset: MeshGpuAsset = {
    kind: 'mesh',
    positions,
    uvs,
    indices,
    indexCount,
    manifoldEdges,
    manifoldEdgeIndexCount: edgeIndices.manifold.length,
    openEdges,
    openEdgeIndexCount: edgeIndices.open.length,
    texture,
    mask,
    dispose: () => {
      positions.destroy();
      uvs.destroy();
      indices.destroy();
      manifoldEdges.destroy();
      openEdges.destroy();
      texture.destroy();
      asset.mask.destroy(); // read at dispose time: writeMeshMask may have swapped it
    },
  };
  return asset;
}
