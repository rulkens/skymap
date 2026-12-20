/**
 * aerialPerspectiveRenderer — the camera-local froxel bake
 * (`aerialPerspective/bake.wesl`) and its depth-keyed apply
 * (`aerialPerspective/fragment.wesl`). Built by `atmosphereShellRenderer` over
 * the bundles it already owns, so the fog reads the same `ScatteringParams`,
 * twilight knobs and startup LUTs the shell does — one atmosphere, two consumers.
 */

import type { AerialBundleResources } from '../@types/AerialBundleResources';
import type { AerialPerspectiveRenderer } from '../@types/AerialPerspectiveRenderer';
import { DUAL_SOURCE_FEATURE } from '../../../../data/rendering/dualSourceBlend';
import { FROXEL_DIMS } from '../data/froxelVolume';
import { ATMOSPHERE_UNIFORM_FLOATS } from './packAtmosphereUniforms';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { computePipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  APPLY_LAYOUT,
  BAKE_LAYOUT,
  BAKE_PIPELINE,
  FROXEL_FORMAT,
  applyAddPipelineSpec,
  applyDualSourcePipelineSpec,
  applyMultiplyPipelineSpec,
  skyAddPipelineSpec,
  skyMultiplyPipelineSpec,
} from './aerialPerspectivePipelines';

/** Matches `bake.wesl`'s `@workgroup_size(8, 8, 1)` over (x, y); z is its loop. */
const BAKE_WORKGROUP_SIZE = 8;

export async function createAerialPerspectiveRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  sampler: GPUSampler,
  placeholderRingView: GPUTextureView,
  bodies: ReadonlyMap<string, AerialBundleResources>,
): Promise<AerialPerspectiveRenderer> {
  // ONE pair for the whole renderer, not one per body: the volume is keyed on
  // the CAMERA's screen rays, and the camera is inside at most one atmosphere.
  function createVolume(label: string): GPUTexture {
    return device.createTexture({
      label,
      dimension: '3d',
      size: [FROXEL_DIMS.x, FROXEL_DIMS.y, FROXEL_DIMS.z],
      format: FROXEL_FORMAT,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
  }
  const froxelInScatterTex = createVolume('atmosphere-froxel-inscatter');
  const froxelTransmittanceTex = createVolume('atmosphere-froxel-transmittance');
  const froxelInScatterView = froxelInScatterTex.createView();
  const froxelTransmittanceView = froxelTransmittanceTex.createView();

  const bakeBgl = bindGroupLayout(device, BAKE_LAYOUT);
  const applyBgl = bindGroupLayout(device, APPLY_LAYOUT);
  const dualSource = device.features.has(DUAL_SOURCE_FEATURE);
  // The multiply/add pair is built even where dual-source replaces it, as it always was.
  // One draw where the device blends two sources, so `aerialSample` runs once per
  // pixel, not twice; the pair is the fallback. In draw order either way.
  const [
    bakePipeline,
    applyMultiplyPipeline,
    applyAddPipeline,
    dualSourcePipeline,
    skyMultiplyPipeline,
    skyAddPipeline,
  ] = await Promise.all([
    computePipeline(device, BAKE_PIPELINE),
    renderPipeline(device, applyMultiplyPipelineSpec(targetFormat)),
    renderPipeline(device, applyAddPipelineSpec(targetFormat)),
    dualSource ? renderPipeline(device, applyDualSourcePipelineSpec(targetFormat)) : null,
    // The ground passes after the probe sky overdraw it.
    renderPipeline(device, skyMultiplyPipelineSpec(targetFormat)),
    renderPipeline(device, skyAddPipelineSpec(targetFormat)),
  ]);
  const applyPipelines =
    dualSourcePipeline === null ? [applyMultiplyPipeline, applyAddPipeline] : [dualSourcePipeline];

  type BodyBinding = {
    readonly shellUniformBuffer: GPUBuffer;
    /** Binds nothing `reconcile` replaces — the startup LUTs and three buffers. */
    readonly bakeGroup: GPUBindGroup;
    /** Bindings 0-7; only binding 8, the depth view, varies. */
    applyEntries: readonly GPUBindGroupEntry[];
    /** Last built apply group, keyed on the depth view it was built over. */
    applyGroup: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null;
    /** The probe faces' own uniform record, so `writeUniforms`' write stays the main view's alone. */
    readonly probeSkyUniformBuffer: GPUBuffer;
    probeSkyGroup: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null;
  };
  const perBody = new Map<string, BodyBinding>();

  // Binding 5 is the SHELL's uniform buffer, the same record the apply binds at
  // binding 0: bake and apply must unproject identical rays or the volume is
  // sampled along a ray it was never marched down.
  function bakeGroupFor(bodyId: string, bundle: AerialBundleResources): GPUBindGroup {
    return device.createBindGroup({
      label: `atmosphere-froxel-bg-${bodyId}`,
      layout: bakeBgl,
      entries: [
        { binding: 0, resource: { buffer: bundle.scatteringBuffer } },
        { binding: 1, resource: { buffer: bundle.skyViewParamsBuffer } },
        { binding: 2, resource: bundle.transmittanceTex.createView() },
        { binding: 3, resource: bundle.multiScatterTex.createView() },
        { binding: 4, resource: sampler },
        { binding: 5, resource: { buffer: bundle.shellUniformBuffer } },
        { binding: 6, resource: froxelInScatterView },
        { binding: 7, resource: froxelTransmittanceView },
      ],
    });
  }

  function applyEntriesFor(bundle: AerialBundleResources): readonly GPUBindGroupEntry[] {
    return [
      { binding: 0, resource: { buffer: bundle.shellUniformBuffer } },
      { binding: 1, resource: sampler },
      { binding: 2, resource: bundle.skyViewTex.createView() },
      { binding: 3, resource: bundle.transmittanceTex.createView() },
      // ALWAYS the placeholder strip, never the body's real ring: inside the
      // shell `tNear` is 0, far short of any seeded ring's `tRing`, so
      // `sampleShellSegment`'s ring-in-front branch (`tRing > 0 && tRing < tNear`)
      // is unreachable — which keeps this group keyed on the depth view alone.
      { binding: 4, resource: placeholderRingView },
      { binding: 5, resource: { buffer: bundle.scatteringBuffer } },
      { binding: 6, resource: froxelInScatterView },
      { binding: 7, resource: froxelTransmittanceView },
    ];
  }

  for (const [bodyId, bundle] of bodies) {
    perBody.set(bodyId, {
      shellUniformBuffer: bundle.shellUniformBuffer,
      bakeGroup: bakeGroupFor(bodyId, bundle),
      applyEntries: applyEntriesFor(bundle),
      applyGroup: null,
      probeSkyUniformBuffer: device.createBuffer({
        label: `atmosphere-probe-sky-uniforms-${bodyId}`,
        size: ATMOSPHERE_UNIFORM_FLOATS * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }),
      probeSkyGroup: null,
    });
  }

  const bakeDispatchX = Math.ceil(FROXEL_DIMS.x / BAKE_WORKGROUP_SIZE);
  const bakeDispatchY = Math.ceil(FROXEL_DIMS.y / BAKE_WORKGROUP_SIZE);

  function bindingFor(bodyId: string): BodyBinding {
    const binding = perBody.get(bodyId);
    if (binding === undefined) {
      throw new Error(`aerialPerspectiveRenderer: unknown body id '${bodyId}'`);
    }
    return binding;
  }

  // The shell's tier `reconcile` DESTROYS and recreates `skyViewTex`, and a
  // bind group holds the view, not the variable — so it must tell us too. Only
  // the apply reads that texture; the bake group survives untouched.
  function rebind(bodyId: string, bundle: AerialBundleResources): void {
    const binding = perBody.get(bodyId);
    if (binding === undefined) return;
    binding.applyEntries = applyEntriesFor(bundle);
    binding.applyGroup = null;
    binding.probeSkyGroup = null;
  }

  function writeUniforms(bodyId: string, uniforms: Float32Array): void {
    device.queue.writeBuffer(bindingFor(bodyId).shellUniformBuffer, 0, uniforms);
  }

  function bake(pass: GPUComputePassEncoder, bodyId: string): void {
    pass.setPipeline(bakePipeline);
    pass.setBindGroup(0, bindingFor(bodyId).bakeGroup);
    pass.dispatchWorkgroups(bakeDispatchX, bakeDispatchY, 1);
  }

  function draw(pass: GPURenderPassEncoder, bodyId: string, depthView: GPUTextureView): void {
    const binding = bindingFor(bodyId);

    if (binding.applyGroup === null || binding.applyGroup.depthView !== depthView) {
      binding.applyGroup = {
        depthView,
        group: device.createBindGroup({
          label: `atmosphere-aerial-bg-${bodyId}`,
          layout: applyBgl,
          entries: [...binding.applyEntries, { binding: 8, resource: depthView }],
        }),
      };
    }
    pass.setBindGroup(0, binding.applyGroup.group);

    // MULTIPLY strictly before ADD: the multiply draw scales whatever is
    // already in the target, so running it second would attenuate this pass's
    // own in-scatter by its own transmittance.
    for (const pipeline of applyPipelines) {
      pass.setPipeline(pipeline);
      pass.draw(3);
    }
  }

  // Every pixel takes the apply's sky branch: the far placeholder is the depth it reads, and
  // a capture face is its own submit, so one buffer per body serves all six faces in turn.
  function drawSky(
    pass: GPURenderPassEncoder,
    bodyId: string,
    uniforms: Float32Array,
    farDepthView: GPUTextureView,
  ): void {
    const binding = bindingFor(bodyId);
    device.queue.writeBuffer(binding.probeSkyUniformBuffer, 0, uniforms);
    if (binding.probeSkyGroup === null || binding.probeSkyGroup.depthView !== farDepthView) {
      binding.probeSkyGroup = {
        depthView: farDepthView,
        group: device.createBindGroup({
          label: `atmosphere-probe-sky-bg-${bodyId}`,
          layout: applyBgl,
          entries: [
            { binding: 0, resource: { buffer: binding.probeSkyUniformBuffer } },
            ...binding.applyEntries.filter((entry) => entry.binding !== 0),
            { binding: 8, resource: farDepthView },
          ],
        }),
      };
    }
    pass.setBindGroup(0, binding.probeSkyGroup.group);
    pass.setPipeline(skyMultiplyPipeline);
    pass.draw(3);
    pass.setPipeline(skyAddPipeline);
    pass.draw(3);
  }

  function destroy(): void {
    for (const binding of perBody.values()) binding.probeSkyUniformBuffer.destroy();
    perBody.clear();
    froxelInScatterTex.destroy();
    froxelTransmittanceTex.destroy();
  }

  return {
    label: 'aerialPerspectiveRenderer',
    writeUniforms,
    bake,
    draw,
    drawSky,
    rebind,
    destroy,
  };
}
