import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { TexturedMeshGeometry } from '../../../scene-recon/pack/packMeshGlb';
import { meshEdgeIndices } from './meshEdgeIndices';
import { packMaskPolygon } from './packMaskPolygon';
import type { MeshGpuAsset } from './renderResources';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { indexBuffer } from '../../../../src/services/gpu/resources/indexBuffer';
import { storageBuffer } from '../../../../src/services/gpu/resources/storageBuffer';
import { vertexBuffer } from '../../../../src/services/gpu/resources/vertexBuffer';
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

  // A closed mesh has an empty open-edge class, and WebGPU rejects a zero-size buffer; a 4-byte
  // stub keeps the draw path branch-free (drawIndexed(0) is valid and draws nothing).
  const bytesOf = (source: Float32Array | Uint32Array): number => Math.max(source.byteLength, 4);
  const label = (name: string): string => `scene-workbench-mesh-${name}`;

  const positions = createResource(
    device,
    vertexBuffer(bytesOf(geometry.positions), geometry.positions),
    label('positions'),
  );
  const uvs = createResource(
    device,
    vertexBuffer(bytesOf(geometry.uvs), geometry.uvs),
    label('uvs'),
  );
  const indices = createResource(
    device,
    indexBuffer(bytesOf(geometry.indices), geometry.indices),
    label('indices'),
  );
  const edgeIndices = meshEdgeIndices(geometry.indices);
  const manifoldEdges = createResource(
    device,
    indexBuffer(bytesOf(edgeIndices.manifold), edgeIndices.manifold),
    label('manifold-edges'),
  );
  const openEdges = createResource(
    device,
    indexBuffer(bytesOf(edgeIndices.open), edgeIndices.open),
    label('open-edges'),
  );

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
  const mask = createResource(
    device,
    storageBuffer(packMaskPolygon(null).byteLength),
    label('mask'),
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
