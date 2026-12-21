/**
 * meshBodyRenderer — one shared pipeline for lit triangle-mesh bodies, with
 * per-mesh buffers/textures/uniforms in a `Map`. Unlike the sphere bodies it
 * draws the AUTHORED surface, in metres: unculled (glTF `doubleSided` sheets —
 * see the pipeline's `cullMode`), no proxy inflation, no analytic silhouette
 * recovery. The vertex layout and the material bindings come from
 * `MESH_VERTEX_SLOTS` / `MESH_TEXTURE_SLOTS`, so the pipeline descriptor and
 * the upload path cannot disagree about a stride, a location or a format. An id
 * with no asset draws nothing. It also owns the sun shadow array: one depth layer per
 * slot, re-rendered only when its body's mesh or mesh-frame sun moves (`renderShadows`).
 */

import { rendererFacet } from '../../rendererFacet';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { MeshBodyRenderer } from '../../../../@types/rendering/MeshBodyRenderer';
import type { MeshResources } from '../../../../@types/rendering/MeshResources';
import type { MeshProbe } from '../../../../@types/rendering/MeshProbe';
import type { MeshAsset } from '../../../../@types/data/mesh/MeshAsset';
import type { MeshShadowCaster } from '../../../../@types/rendering/MeshShadowCaster';
import type { MeshShadowSlot } from '../../../../@types/rendering/MeshShadowSlot';
import type { MeshGroundCaster } from '../../../../@types/rendering/MeshGroundCaster';
import type { MeshShadowLayer } from '../../../../@types/rendering/MeshShadowLayer';
import type { ClaimTimestampWrites } from '../../../../@types/gpu/timing/ClaimTimestampWrites';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import {
  MESH_SHADOW_GROUND_CASTERS,
  MESH_SHADOW_MAP_PX,
  MESH_SHADOW_SAMPLER,
  MESH_SHADOW_SLOTS,
  MESH_SHADOW_SPHERE_PAD,
} from '../../../../data/mesh/meshShadowMap';
import { assignMeshShadowSlots } from '../../../../utils/meshBodies/assignMeshShadowSlots';
import { meshShadowLightFromMesh } from '../../../../utils/meshBodies/meshShadowLightFromMesh';
import { meshShadowLightFromLocal } from '../../../../utils/meshBodies/meshShadowLightFromLocal';
import { meshShadowLightFromEye } from '../../../../utils/meshBodies/meshShadowLightFromEye';
import { meshShadowNeedsRender } from '../../../../utils/meshBodies/meshShadowNeedsRender';
import { narrowMat4 } from '../../../../utils/math/narrowMat4';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../../compositions/appCubemapCaptures';
import { MESH_BODY_UNIFORM_BYTES } from '../../../../data/mesh/meshBodyUniformLayout';
import { CONTACT_SHADOW_UNIFORM_BYTES } from '../../../../data/mesh/contactShadowUniformLayout';
import { MESH_VERTEX_SLOTS } from '../../../../data/mesh/meshVertexSlots';
import { MESH_TEXTURE_SLOTS } from '../../../../data/mesh/meshTextureSlots';
import { generateMipChain, mipLevelCount } from '../../lib/generateMipChain';
import { mipChainPipeline } from '../../lib/mipChainPipelines';
import { PROBE_FORMAT, PROBE_PREFILTER_PIPELINE } from '../../lib/prefilterCubeGgxPipelines';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import {
  MESH_BODY_LAYOUT,
  MESH_CONTACT_LAYOUT,
  MESH_GLOBAL_LAYOUT,
  MESH_HORIZON_LAYOUT,
  SHADOW_DEPTH_UNIFORM_BYTES,
  MESH_SHADOW_LAYOUT,
  PROBE_BINDING,
  meshBodyPipeline,
  meshContactPipeline,
  meshShadowPipeline,
} from './meshBodyRendererPipelines';
import { pipelineReady } from '../../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import type { ContactShadowResources } from '../../../../@types/rendering/ContactShadowResources';

// The unit cube as 12 non-indexed triangles, generated in the vertex stage.
const CUBE_VERTEX_COUNT = 36;

/**
 * @param init.reversedZ selects this slab's depth convention (single-sourced in
 *   `SLAB_REVERSED_Z`): `false` ⇒ smaller-z-wins (`depthCompare: 'less'`),
 *   `true` ⇒ reversed-Z greater-wins. Resolved through `resolveDepthCompare`.
 * @param init.envBrdfLut the split-sum LUT loaded once at boot
 *   (`resources/loadEnvBrdfLut.ts`) and shared by every mesh body.
 */
export async function createMeshBodyRenderer(init: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
  readonly depthFormat: GPUTextureFormat;
  readonly reversedZ: boolean;
  readonly envBrdfLut: GPUTexture;
}): Promise<MeshBodyRenderer> {
  const { device, targetFormat, depthFormat, reversedZ, envBrdfLut } = init;

  // One spec per texture format, held so `setMesh` and the upload fetch the same object.
  const mipSpecs = new Map(
    MESH_TEXTURE_SLOTS.map((slot): [GPUTextureFormat, RenderPipelineSpec] => [
      slot.format,
      mipChainPipeline(slot.format),
    ]),
  );

  const sampler = device.createSampler({
    label: 'meshBody-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    addressModeU: 'repeat',
    addressModeV: 'repeat',
  });

  // Clamp-to-edge is load-bearing, not a default: the LUT is read at
  // (NoV, roughness), and a wrapping sampler turns grazing NoV → 0 into the
  // NoV = 1 column — a bright rim exactly where the Fresnel term should peak.
  const lutSampler = device.createSampler({
    label: 'meshBody-lut-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'clamp-to-edge',
    addressModeV: 'clamp-to-edge',
  });

  const bodyBindGroupLayout = bindGroupLayout(device, MESH_BODY_LAYOUT);
  const globalBindGroup = device.createBindGroup({
    label: 'meshBody-global-bg',
    layout: bindGroupLayout(device, MESH_GLOBAL_LAYOUT),
    entries: [
      { binding: 0, resource: sampler },
      { binding: 1, resource: envBrdfLut.createView({ label: 'meshBody-envBrdf-view' }) },
      { binding: 2, resource: lutSampler },
    ],
  });

  // The sun shadow array: a 2D view per layer to render into, one array view to read. Sized by
  // `renderShadows`' `mapPx`, so every view and bind group holding it is re-made with it.
  function createShadowMap(mapPx: number) {
    const texture = device.createTexture({
      label: 'meshBody-shadow-map',
      size: [mapPx, mapPx, MESH_SHADOW_SLOTS],
      format: 'depth16unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const view = texture.createView({ label: 'meshBody-shadow-map-view', dimension: '2d-array' });
    const layerViews = Array.from({ length: MESH_SHADOW_SLOTS }, (_, layer) =>
      texture.createView({
        label: `meshBody-shadow-layer-${layer}`,
        dimension: '2d',
        baseArrayLayer: layer,
        arrayLayerCount: 1,
      }),
    );
    return { mapPx, texture, view, layerViews };
  }
  let shadowMap = createShadowMap(MESH_SHADOW_MAP_PX);
  const shadowSampler = device.createSampler(MESH_SHADOW_SAMPLER);

  const horizonBindGroupLayout = bindGroupLayout(device, MESH_HORIZON_LAYOUT);
  const horizonBindGroupOf = (view: GPUTextureView, label: string) =>
    device.createBindGroup({
      label,
      layout: horizonBindGroupLayout,
      entries: [
        { binding: 0, resource: view },
        { binding: 1, resource: shadowMap.view },
        { binding: 2, resource: shadowSampler },
      ],
    });
  // Bound off the ground, where every rect is zero and the lookup reads nothing.
  const horizonStandIn = device.createTexture({
    label: 'meshBody-horizon-stand-in',
    size: [1, 1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  const horizonStandInView = horizonStandIn.createView();
  let horizonStandInBindGroup = horizonBindGroupOf(
    horizonStandInView,
    'meshBody-horizon-stand-in-bg',
  );
  // Cached on the atlas view's identity, as `drawContactShadow` caches its own; dropped with
  // the shadow array it also binds.
  let horizonAtlasBinding: { view: GPUTextureView; bindGroup: GPUBindGroup } | null = null;

  const bodySpec = meshBodyPipeline(targetFormat, depthFormat, reversedZ);
  const contactSpec = meshContactPipeline(targetFormat);
  const shadowBindGroupLayout = bindGroupLayout(device, MESH_SHADOW_LAYOUT);
  const contactBindGroupLayout = bindGroupLayout(device, MESH_CONTACT_LAYOUT);

  // One uniform buffer per layer: every dirty layer is encoded into the same submit, so a
  // shared buffer would hand all of them the last layer's matrix.
  const shadowUniforms = Array.from({ length: MESH_SHADOW_SLOTS }, (_, layer) => {
    const buffer = device.createBuffer({
      label: `meshBody-shadow-uniform-${layer}`,
      size: SHADOW_DEPTH_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const bindGroup = device.createBindGroup({
      label: `meshBody-shadow-bg-${layer}`,
      layout: shadowBindGroupLayout,
      entries: [{ binding: 0, resource: { buffer } }],
    });
    return { buffer, bindGroup };
  });

  // What each layer holds, null when free; `rankedLayers` the held ones nearest first, the
  // order ground casters are taken in.
  let shadowLayers: (MeshShadowLayer | null)[] = new Array<MeshShadowLayer | null>(
    MESH_SHADOW_SLOTS,
  ).fill(null);
  let rankedLayers: readonly MeshShadowLayer[] = [];

  // A reloaded or cleared mesh drops its layer, so the next `renderShadows` redraws or frees it.
  function dropShadowLayer(id: string): void {
    shadowLayers = shadowLayers.map((layer) => (layer?.caster.id === id ? null : layer));
    rankedLayers = rankedLayers.filter((layer) => layer.caster.id !== id);
  }

  const meshes = new Map<string, MeshResources>();

  function releaseResources(res: MeshResources): void {
    for (const buffer of res.vertexBuffers) buffer.destroy();
    res.indexBuffer.destroy();
    for (const texture of res.textures) texture.destroy();
    res.probe.cube.destroy();
    res.probe.depth.destroy();
    res.uniformBuffer.destroy();
    res.contactShadow?.texture.destroy();
    res.contactShadow?.uniformBuffer.destroy();
  }

  // The capture writes the cube's mip 0 face by face and `prefilterCubeGgx`
  // renders the mips below it, so both textures are colour/depth attachments
  // as well as sampled. The chain runs to 1 px: its last mip is the
  // roughness-1 level the fragment's diffuse term reads.
  const probeFaceSizePx = APP_CUBEMAP_CAPTURE_REGISTRY.probe.faceSizePx;
  const probeMipLevelCount = mipLevelCount(probeFaceSizePx, probeFaceSizePx);

  function mintProbe(id: string): MeshProbe {
    const cube = device.createTexture({
      label: `meshBody-probe-${id}`,
      size: [probeFaceSizePx, probeFaceSizePx, 6],
      format: PROBE_FORMAT,
      mipLevelCount: probeMipLevelCount,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const depth = device.createTexture({
      label: `meshBody-probe-depth-${id}`,
      size: [probeFaceSizePx, probeFaceSizePx, 1],
      format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    // The first capture's prefilter fetches this pipeline, so start it with the mesh.
    pipelineReady(device, PROBE_PREFILTER_PIPELINE);
    return { cube, depth };
  }

  function uploadTexture(id: string, field: string, format: GPUTextureFormat, src: ImageBitmap) {
    const levels = mipLevelCount(src.width, src.height);
    const texture = device.createTexture({
      label: `meshBody-${field}-${id}`,
      size: [src.width, src.height, 1],
      format,
      mipLevelCount: levels,
      // RENDER_ATTACHMENT is required: generateMipChain renders each level
      // below 0 as a downsample pass.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    // No `flipY`, unlike the sphere bodies: baked mesh UVs use the glTF/Blender
    // convention (v=0 at the image's top row), which is what an unflipped copy
    // gives.
    device.queue.copyExternalImageToTexture({ source: src }, { texture }, [
      src.width,
      src.height,
      1,
    ]);
    generateMipChain(device, texture, pipeline(device, mipSpecs.get(format)!));
    return texture;
  }

  // No mip chain: the contact-shadows pass samples mip 0 only. RENDER_ATTACHMENT
  // is still required — copyExternalImageToTexture rejects a destination
  // without it, which silently leaves the mask all zeros.
  function uploadContactShadow(id: string, src: ImageBitmap): ContactShadowResources {
    const texture = device.createTexture({
      label: `meshBody-contact-${id}`,
      size: [src.width, src.height, 1],
      format: 'r8unorm',
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    device.queue.copyExternalImageToTexture({ source: src }, { texture }, [
      src.width,
      src.height,
      1,
    ]);
    const uniformBuffer = device.createBuffer({
      label: `meshBody-contact-uniform-${id}`,
      size: CONTACT_SHADOW_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    return { texture, uniformBuffer, bindGroup: null, depthView: null };
  }

  // Resolves once the mip blits are compiled and the textures filled: a slot is resident only then.
  async function setMesh(id: string, asset: MeshAsset): Promise<void> {
    await Promise.all([...mipSpecs.values()].map((spec) => renderPipeline(device, spec)));
    const existing = meshes.get(id);
    if (existing !== undefined) {
      releaseResources(existing);
      // Drop the entry BEFORE rebuilding: a throw below would otherwise leave
      // `hasMesh` true over destroyed buffers.
      meshes.delete(id);
      dropShadowLayer(id);
    }

    const vertexBuffers = MESH_VERTEX_SLOTS.map((slot) => {
      const data = asset[slot.field];
      const buffer = device.createBuffer({
        label: `meshBody-${slot.field}-${id}`,
        size: data.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(buffer, 0, data);
      return buffer;
    });

    const indexBuffer = device.createBuffer({
      label: `meshBody-index-${id}`,
      size: asset.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(indexBuffer, 0, asset.indices);

    const textures = MESH_TEXTURE_SLOTS.map((slot) =>
      uploadTexture(id, slot.field, slot.format, asset[slot.field]),
    );

    const probe = mintProbe(id);
    const contactShadow = asset.contactShadow && uploadContactShadow(id, asset.contactShadow);

    const uniformBuffer = device.createBuffer({
      label: `meshBody-uniform-${id}`,
      size: MESH_BODY_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    meshes.set(id, {
      boundingRadiusM: asset.boundingRadiusM,
      vertexBuffers,
      indexBuffer,
      indexCount: asset.indexCount,
      textures,
      probe,
      uniformBuffer,
      contactShadow,
      bindGroup: device.createBindGroup({
        label: `meshBody-bg-${id}`,
        layout: bodyBindGroupLayout,
        entries: [
          { binding: 0, resource: { buffer: uniformBuffer } },
          ...MESH_TEXTURE_SLOTS.map((slot, i) => ({
            binding: slot.binding,
            resource: textures[i]!.createView(),
          })),
          {
            binding: PROBE_BINDING,
            resource: probe.cube.createView({
              label: `meshBody-probe-view-${id}`,
              dimension: 'cube',
            }),
          },
        ],
      }),
    });
  }

  function probeOf(id: string): MeshProbe | null {
    return meshes.get(id)?.probe ?? null;
  }

  function clearMesh(id: string): void {
    const res = meshes.get(id);
    if (res === undefined) return;
    releaseResources(res);
    meshes.delete(id);
    dropShadowLayer(id);
  }

  function hasMesh(id: string): boolean {
    return meshes.has(id);
  }

  function horizonBindGroup(view: GPUTextureView | null): GPUBindGroup {
    if (view === null) return horizonStandInBindGroup;
    if (horizonAtlasBinding?.view !== view) {
      horizonAtlasBinding = { view, bindGroup: horizonBindGroupOf(view, 'meshBody-horizon-bg') };
    }
    return horizonAtlasBinding.bindGroup;
  }

  function draw(
    pass: GPURenderPassEncoder,
    id: string,
    uniforms: Float32Array,
    horizonAtlas: GPUTextureView | null,
  ): void {
    const res = meshes.get(id);
    if (res === undefined) return;
    // Write THIS id's own uniform buffer immediately before its draw:
    // interleaving `writeBuffer` with `submit` does not preserve order, so a
    // shared buffer would let a later body's write decide this body's matrix.
    device.queue.writeBuffer(res.uniformBuffer, 0, uniforms);
    pass.setPipeline(pipeline(device, bodySpec));
    pass.setBindGroup(0, res.bindGroup);
    pass.setBindGroup(1, globalBindGroup);
    pass.setBindGroup(2, horizonBindGroup(horizonAtlas));
    for (let slot = 0; slot < res.vertexBuffers.length; slot++) {
      pass.setVertexBuffer(slot, res.vertexBuffers[slot]!);
    }
    pass.setIndexBuffer(res.indexBuffer, 'uint32');
    pass.drawIndexed(res.indexCount);
  }

  function drawContactShadow(
    pass: GPURenderPassEncoder,
    id: string,
    uniforms: Float32Array,
    depthView: GPUTextureView,
  ): void {
    const contact = meshes.get(id)?.contactShadow;
    if (contact === undefined) return;
    if (contact.depthView !== depthView) {
      contact.depthView = depthView;
      contact.bindGroup = device.createBindGroup({
        label: `meshBody-contact-bg-${id}`,
        layout: contactBindGroupLayout,
        entries: [
          { binding: 0, resource: { buffer: contact.uniformBuffer } },
          { binding: 1, resource: contact.texture.createView() },
          // The LUT's sampler is exactly the mask's: linear, clamp-to-edge.
          { binding: 2, resource: lutSampler },
          { binding: 3, resource: depthView },
        ],
      });
    }
    // Own buffer per body, written right before its draw — the `draw` rule above.
    device.queue.writeBuffer(contact.uniformBuffer, 0, uniforms);
    pass.setPipeline(pipeline(device, contactSpec));
    pass.setBindGroup(0, contact.bindGroup);
    pass.draw(CUBE_VERTEX_COUNT);
  }

  function resizeShadowMap(mapPx: number): void {
    shadowMap.texture.destroy();
    shadowMap = createShadowMap(mapPx);
    horizonStandInBindGroup = horizonBindGroupOf(
      horizonStandInView,
      'meshBody-horizon-stand-in-bg',
    );
    horizonAtlasBinding = null;
  }

  function renderShadows(
    encoder: GPUCommandEncoder,
    casters: readonly MeshShadowCaster[],
    mapPx: number,
    claimTimestampWrites: ClaimTimestampWrites,
  ): void {
    // A new size starts from an empty array: every held layer redraws below.
    const resized = mapPx !== shadowMap.mapPx;
    if (resized) resizeShadowMap(mapPx);
    const ranked = casters
      .filter((caster) => meshes.has(caster.id))
      .sort((a, b) => a.cameraDistanceSq - b.cameraDistanceSq)
      .slice(0, MESH_SHADOW_SLOTS);
    const casterOf = new Map(ranked.map((caster) => [caster.id, caster]));
    const owners = assignMeshShadowSlots(
      shadowLayers.map((layer) => layer?.caster.id ?? null),
      ranked.map((caster) => caster.id),
    );
    const dirty: number[] = [];
    shadowLayers = owners.map((id, slot) => {
      if (id === null) return null;
      const caster = casterOf.get(id)!;
      const held = shadowLayers[slot];
      if (
        !resized &&
        held?.caster.id === id &&
        !meshShadowNeedsRender(held.rendered, caster.sunDirMesh)
      ) {
        return { ...held, caster };
      }
      dirty.push(slot);
      const radiusM = meshes.get(id)!.boundingRadiusM;
      return {
        rendered: caster.sunDirMesh,
        shadow: {
          slot,
          lightFromMesh: meshShadowLightFromMesh(caster.sunDirMesh, radiusM),
          texelM: (2 * radiusM * MESH_SHADOW_SPHERE_PAD) / mapPx,
        },
        caster,
      };
    });
    rankedLayers = ranked.map(
      (caster) => shadowLayers.find((layer) => layer?.caster.id === caster.id)!,
    );
    if (dirty.length === 0) return;

    // One timing slot spans every layer drawn: it opens on the first pass, closes on the last.
    const timestampWrites = claimTimestampWrites().timestampWrites;
    dirty.forEach((slot, i) => {
      const layer = shadowLayers[slot]!;
      const res = meshes.get(layer.caster.id)!;
      const uniform = shadowUniforms[slot]!;
      device.queue.writeBuffer(uniform.buffer, 0, narrowMat4(layer.shadow.lightFromMesh));
      const pass = encoder.beginRenderPass({
        label: `meshBody-shadow-pass-${slot}`,
        colorAttachments: [],
        depthStencilAttachment: {
          view: shadowMap.layerViews[slot]!,
          depthClearValue: 1,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
        // A middle pass carries none: WebGPU rejects timestampWrites naming no index.
        ...(timestampWrites &&
          (i === 0 || i === dirty.length - 1) && {
            timestampWrites: {
              querySet: timestampWrites.querySet,
              ...(i === 0 && {
                beginningOfPassWriteIndex: timestampWrites.beginningOfPassWriteIndex,
              }),
              ...(i === dirty.length - 1 && {
                endOfPassWriteIndex: timestampWrites.endOfPassWriteIndex,
              }),
            },
          }),
      });
      pass.setPipeline(pipeline(device, meshShadowPipeline));
      pass.setBindGroup(0, uniform.bindGroup);
      pass.setVertexBuffer(0, res.vertexBuffers[0]!);
      pass.setIndexBuffer(res.indexBuffer, 'uint32');
      pass.drawIndexed(res.indexCount);
      pass.end();
    });
  }

  function shadowOf(id: string): MeshShadowSlot | null {
    return rankedLayers.find((layer) => layer.caster.id === id)?.shadow ?? null;
  }

  function groundCasters(hostId: string, eyeRelBodyM: Readonly<Vec3>): readonly MeshGroundCaster[] {
    return rankedLayers
      .filter((layer) => layer.caster.groundHostId === hostId)
      .slice(0, MESH_SHADOW_GROUND_CASTERS)
      .map(({ shadow, caster }) => ({
        slot: shadow.slot,
        lightFromEye: narrowMat4(
          meshShadowLightFromEye(
            meshShadowLightFromLocal(shadow.lightFromMesh, caster.rotM),
            eyeRelBodyM,
            caster.posM,
          ),
        ),
      }));
  }

  function destroy(): void {
    for (const res of meshes.values()) releaseResources(res);
    meshes.clear();
    horizonStandIn.destroy();
    horizonAtlasBinding = null;
    shadowMap.texture.destroy();
    for (const uniform of shadowUniforms) uniform.buffer.destroy();
    shadowLayers = shadowLayers.map(() => null);
    rankedLayers = [];
  }

  const renderer: MeshBodyRenderer = {
    label: 'meshBodyRenderer',
    setMesh,
    clearMesh,
    hasMesh,
    probeOf,
    draw,
    drawContactShadow,
    renderShadows,
    shadowOf,
    groundCasters,
    pipelineSpecs: [bodySpec],
    contact: rendererFacet('meshBodyContact', [contactSpec]),
    shadow: rendererFacet('meshBodyShadow', [meshShadowPipeline]),
    get shadowMapView() {
      return shadowMap.view;
    },
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
