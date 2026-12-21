/**
 * earthRenderer: the true-scale textured Earth in the opaque near-field foreground
 * target. A cube-sphere (six level-0 `cubeSphereMesh` faces, one indexed mesh), not
 * `uvSphereMesh`, whose pole caps degenerate and pucker the equirectangular map.
 * Draw at most once per frame: the single non-dynamic uniform slot would race
 * `queue.writeBuffer` against the pending `queue.submit`.
 *
 * Each map kind has a 1x1 placeholder layer (`placeholders`) under a `committed`
 * layer; `setMap` writes the latter, `setPlaceholderMap` the former, so neither can
 * free the other's texture and arrival order is irrelevant. Bitmaps upload with `flipY: true` to match the south-first v.
 */

import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { EarthRenderer } from '../@types/EarthRenderer';
import type { AtlasTileRect } from '../../../../@types/data/AtlasTileRect';
import type { TextureKind } from '../../../../@types/data/TextureKind';
import { cubeSphereMesh } from '../../../../utils/math/cubeSphereMesh';
import { generateMipChain, mipLevelCount } from '../../../../services/gpu/lib/generateMipChain';
import { mipChainPipeline } from '../../../../services/gpu/lib/mipChainPipelines';
import { bodyTextureFormat } from '../../../../utils/bodyTextures/bodyTextureFormat';
import { EARTH_SURFACE_UNIFORM_FLOATS } from './packEarthSurfaceUniforms';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { EARTH_LAYOUT, KIND_CFG, MAP_KINDS, earthPipelineSpec } from './earthPipelines';

/** Per-face grid subdivision: 6 x 48^2 quads in total. */
const CUBESPHERE_FACE_RESOLUTION = 48;

/** Derived from the packer's f32 count so it cannot drift from the layout. */
const UNIFORM_BUFFER_SIZE = EARTH_SURFACE_UNIFORM_FLOATS * 4;

/** Concatenate the six faces into one indexed mesh. Two passes because per-triangle seam duplication makes sizes unknown up front. */
function concatCubeSphereFaces(resolution: number): {
  positions: Float32Array;
  uvs: Float32Array;
  tangents: Float32Array;
  indices: Uint32Array;
} {
  const faces: ReturnType<typeof cubeSphereMesh>[] = [];
  for (let face = 0; face < 6; face++) {
    faces.push(cubeSphereMesh(face, 0, 0, 0, resolution));
  }

  let totalPos = 0;
  let totalUv = 0;
  let totalTan = 0;
  let totalIdx = 0;
  for (const f of faces) {
    totalPos += f.positions.length;
    totalUv += f.uvs.length;
    totalTan += f.tangents.length;
    totalIdx += f.indices.length;
  }

  const positions = new Float32Array(totalPos);
  const uvs = new Float32Array(totalUv);
  const tangents = new Float32Array(totalTan);
  const indices = new Uint32Array(totalIdx);

  let posOff = 0;
  let uvOff = 0;
  let tanOff = 0;
  let idxOff = 0;
  let vertexBase = 0; // running vertex count = index rebase offset for this face
  for (const f of faces) {
    positions.set(f.positions, posOff);
    uvs.set(f.uvs, uvOff);
    tangents.set(f.tangents, tanOff);
    for (let k = 0; k < f.indices.length; k++) {
      indices[idxOff + k] = (f.indices[k] as number) + vertexBase;
    }
    posOff += f.positions.length;
    uvOff += f.uvs.length;
    tanOff += f.tangents.length;
    idxOff += f.indices.length;
    vertexBase += f.positions.length / 3;
  }

  return { positions, uvs, tangents, indices };
}

/**
 * @param reversedZ this slab's depth convention (`SLAB_REVERSED_Z`), resolved by `resolveDepthCompare`.
 * @param horizonConstants `horizonLookupConstants`, passed to the fragment stage as is.
 */
export function createEarthRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
  horizonConstants: Record<string, GPUPipelineConstantValue>,
): EarthRenderer {
  // Tangents (unit +u=east) feed the fragment's tangent-space normal mapping.
  const mesh = concatCubeSphereFaces(CUBESPHERE_FACE_RESOLUTION);
  const indexCount = mesh.indices.length;

  const positionBuffer = device.createBuffer({
    label: 'earth-position-vbo',
    size: mesh.positions.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(positionBuffer, 0, mesh.positions);

  const uvBuffer = device.createBuffer({
    label: 'earth-uv-vbo',
    size: mesh.uvs.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(uvBuffer, 0, mesh.uvs);

  const tangentBuffer = device.createBuffer({
    label: 'earth-tangent-vbo',
    size: mesh.tangents.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(tangentBuffer, 0, mesh.tangents);

  const indexBuffer = device.createBuffer({
    label: 'earth-index-ibo',
    size: mesh.indices.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(indexBuffer, 0, mesh.indices);

  const uniformBuffer = device.createBuffer({
    label: 'earth-uniform-buffer',
    size: UNIFORM_BUFFER_SIZE,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  // `repeat` on u wraps the duplicated seam column; `clamp-to-edge` on v avoids
  // sampling past the poles.
  const sampler = device.createSampler({
    label: 'earth-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    addressModeU: 'repeat',
    addressModeV: 'clamp-to-edge',
  });

  const placeholders = new Map<TextureKind, GPUTexture>();
  for (const kind of MAP_KINDS) {
    const placeholder = device.createTexture({
      label: `earth-placeholder-${kind}`,
      size: [1, 1, 1],
      format: bodyTextureFormat(kind),
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const texel = KIND_CFG[kind].placeholder;
    device.queue.writeTexture(
      { texture: placeholder },
      new Uint8Array(texel),
      { bytesPerRow: texel.length, rowsPerImage: 1 },
      [1, 1, 1],
    );
    placeholders.set(kind, placeholder);
  }

  const committed = new Map<TextureKind, GPUTexture>();

  const layout = bindGroupLayout(device, EARTH_LAYOUT);

  function buildBindGroup(): GPUBindGroup {
    return device.createBindGroup({
      label: 'earth-bg',
      layout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: sampler },
        ...MAP_KINDS.map((kind) => ({
          binding: KIND_CFG[kind].binding,
          resource: (committed.get(kind) ?? placeholders.get(kind)!).createView(),
        })),
      ],
    });
  }
  let bindGroup = buildBindGroup();

  // `cullMode` is the one difference: a capture face mirrors winding (`viewFlipsWinding`).
  const spec = earthPipelineSpec('back', targetFormat, depthFormat, reversedZ, horizonConstants);
  const mirroredSpec = earthPipelineSpec(
    'front',
    targetFormat,
    depthFormat,
    reversedZ,
    horizonConstants,
  );

  // The setters await the mip pipeline before touching any state, so the bind group
  // never holds a retired texture.
  async function setMap(kind: TextureKind, bitmap: ImageBitmap): Promise<void> {
    // Horizon posts are read by `textureLoad` in their baked row order (north first, 2 × 2
    // texels each): flipped, the block rows would swap sectors; mipped, nothing reads it.
    const postLattice = kind === 'horizon';
    const mipPipeline = postLattice
      ? null
      : await renderPipeline(device, mipChainPipeline(bodyTextureFormat(kind)));
    const levels = postLattice ? 1 : mipLevelCount(bitmap.width, bitmap.height);
    const fresh = device.createTexture({
      label: `earth-${kind}`,
      size: [bitmap.width, bitmap.height, 1],
      format: bodyTextureFormat(kind),
      mipLevelCount: levels,
      // RENDER_ATTACHMENT: generateMipChain renders each level below 0.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    // flipY so v=0 is the south row; the material map is co-registered with the albedo.
    device.queue.copyExternalImageToTexture(
      { source: bitmap, flipY: !postLattice },
      { texture: fresh },
      [bitmap.width, bitmap.height, 1],
    );
    if (mipPipeline !== null) generateMipChain(device, fresh, mipPipeline);
    // Retire ONLY a prior committed texture, never the placeholder underneath.
    committed.get(kind)?.destroy();
    committed.set(kind, fresh);
    bindGroup = buildBindGroup();
  }

  /** Free a kind's committed map; the placeholder underneath binds again. */
  function clearMap(kind: TextureKind): void {
    const texture = committed.get(kind);
    if (texture === undefined) return;
    texture.destroy();
    committed.delete(kind);
    bindGroup = buildBindGroup();
  }

  /** `setMap`'s twin: the texture lands in `placeholders`, and only `rect` of the bitmap is copied. */
  async function setPlaceholderMap(
    kind: TextureKind,
    atlas: ImageBitmap,
    rect: AtlasTileRect,
  ): Promise<void> {
    const mipPipeline = await renderPipeline(device, mipChainPipeline(bodyTextureFormat(kind)));
    const levels = mipLevelCount(rect.w, rect.h);
    const fresh = device.createTexture({
      label: `earth-placeholder-${kind}`,
      size: [rect.w, rect.h, 1],
      format: bodyTextureFormat(kind),
      mipLevelCount: levels,
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    // `origin` is in UNFLIPPED source coordinates; `flipY` then applies to the selected
    // region alone, matching a standalone `setMap`. The mock device rasterises
    // nothing, so a wrong-row crop passes CI and is visibly wrong on screen.
    device.queue.copyExternalImageToTexture(
      { source: atlas, origin: { x: rect.x, y: rect.y }, flipY: true },
      { texture: fresh },
      [rect.w, rect.h, 1],
    );
    generateMipChain(device, fresh, mipPipeline);
    // Retire ONLY the prior PLACEHOLDER, never the committed map.
    placeholders.get(kind)?.destroy();
    placeholders.set(kind, fresh);
    bindGroup = buildBindGroup();
  }

  /** How `surfaceTileRenderer` shares this renderer's maps; same resolution as `buildBindGroup`. */
  function getMapView(kind: TextureKind): GPUTextureView {
    return (committed.get(kind) ?? placeholders.get(kind)!).createView();
  }

  function hasMap(kind: TextureKind): boolean {
    return committed.has(kind);
  }

  function draw(pass: GPURenderPassEncoder, uniforms: Float32Array, mirrored: boolean): void {
    device.queue.writeBuffer(uniformBuffer, 0, uniforms);
    pass.setPipeline(pipeline(device, mirrored ? mirroredSpec : spec));
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, positionBuffer);
    pass.setVertexBuffer(1, uvBuffer);
    pass.setVertexBuffer(2, tangentBuffer);
    pass.setIndexBuffer(indexBuffer, 'uint32');
    pass.drawIndexed(indexCount);
  }

  function destroy(): void {
    positionBuffer.destroy();
    uvBuffer.destroy();
    tangentBuffer.destroy();
    indexBuffer.destroy();
    uniformBuffer.destroy();
    // Neither setter frees the other's layer, so teardown releases both.
    for (const texture of committed.values()) texture.destroy();
    for (const placeholder of placeholders.values()) placeholder.destroy();
    committed.clear();
    placeholders.clear();
  }

  const renderer: EarthRenderer = {
    label: 'earthRenderer',
    pipelineSpecs: [spec, mirroredSpec],
    setMap,
    clearMap,
    setPlaceholderMap,
    getMapView,
    hasMap,
    draw,
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
