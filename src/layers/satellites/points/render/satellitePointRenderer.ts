/**
 * satellitePointRenderer — the satellites as screen-sized additive dots in the depthless HDR
 * accumulation, under the trails' occlusion (lib/trailOcclusion.wesl owns group 0 bindings 0-1;
 * ours are 2, the uniforms, and 3, the profile table). One instance = one satellite: its TEME
 * state at the last sweep, packed densely from the valid objects, so a decayed object costs no
 * vertex work. `drawPick` stamps the same instances into the overlay pick target (r32uint), wider
 * than the dot so it can be clicked; it has its own uniform and bind group, so a pick never
 * rewrites what the frame drew with.
 * @module
 */

import { rendererFacet } from '../../../../services/gpu/rendererFacet';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import type { SatelliteSweep } from '../../sweep/@types/SatelliteSweep';
import type { SatellitePointFrame } from '../@types/SatellitePointFrame';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  SATELLITE_INSTANCE_STRIDE,
  SATELLITE_POINTS_LAYOUT,
  SATELLITE_POINT_PICK_PIPELINE,
  satellitePointPipeline,
} from './satellitePointPipelines';
import { SATELLITE_PICK_RADIUS_PX } from '../data/satellitePickRadiusPx';
import { SATELLITE_PROFILE_BYTES } from './packSatelliteProfiles';
import { SATELLITE_PROFILE_CAPACITY } from '../data/satelliteProfileCapacity';
import { packPickWord } from '../../../../data/selectionEncoding';
import {
  OCCLUDER_UNIFORM_BYTES,
  createTrailOcclusionUniforms,
} from '../../../../services/gpu/renderers/bodies/trailOcclusionUniforms';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

/** Byte offsets inside `SatelliteUniforms` (`satellites/points/io.wesl`). */
export const SATELLITE_UNIFORM_OFFSETS = {
  viewProj: 0,
  viewportPx: 64,
  pxPerRad: 72,
  earthKm: 80,
  dtSec: 92,
  temeToWorld0: 96,
  opacity: 108,
  temeToWorld1: 112,
  sizePx: 124,
  temeToWorld2: 128,
  sunDir: 144,
  ambient: 156,
  classOpacity: 160,
  pickBase: 172,
} as const;
export const SATELLITE_UNIFORM_BYTES = 176;

export function createSatellitePointRenderer({
  device,
  targetFormat,
  pickCode: dotPickCode,
}: {
  device: GPUDevice;
  targetFormat: GPUTextureFormat;
  pickCode: number;
}): SatellitePointRenderer {
  const spec = satellitePointPipeline(targetFormat);

  const profileBuffer = device.createBuffer({
    label: 'satellite-points-profiles',
    size: SATELLITE_PROFILE_CAPACITY * SATELLITE_PROFILE_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const drawBinding = createBinding('satellite-points', (frame) => frame.dotRadiusPx);
  // Never narrower than the dot, so a dot tuned large stays clickable to its edge.
  const pickBinding = createBinding('satellite-points-pick', (frame) =>
    Math.max(SATELLITE_PICK_RADIUS_PX, frame.dotRadiusPx),
  );

  let instanceBuffer: GPUBuffer | null = null;
  let instanceCount = 0;
  let sweep: SatelliteSweep | null = null;
  const uniformScratch = new Float32Array(SATELLITE_UNIFORM_BYTES / 4);
  new Uint32Array(uniformScratch.buffer)[SATELLITE_UNIFORM_OFFSETS.pickBase / 4] = packPickWord(
    dotPickCode,
    0,
  );

  /** One uniform + occluder buffer pair and its bind group, rebuilt when the depth view changes. */
  function createBinding(label: string, sizePxOf: (frame: SatellitePointFrame) => number) {
    const occluderBuffer = device.createBuffer({
      label: `${label}-occluder-uniform`,
      size: OCCLUDER_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const uniformBuffer = device.createBuffer({
      label: `${label}-uniform`,
      size: SATELLITE_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const occluderUniforms = createTrailOcclusionUniforms();
    let cached: { readonly depthView: GPUTextureView; readonly group: GPUBindGroup } | null = null;
    return {
      bind(frame: SatellitePointFrame): GPUBindGroup {
        occluderUniforms.write(frame.occluders, frame.depth.frame, frame.viewportPx);
        device.queue.writeBuffer(occluderBuffer, 0, occluderUniforms.scratch);
        writeUniforms(uniformBuffer, frame, sizePxOf(frame));
        if (cached === null || cached.depthView !== frame.depth.view) {
          cached = {
            depthView: frame.depth.view,
            group: device.createBindGroup({
              label: `${label}-bg`,
              layout: bindGroupLayout(device, SATELLITE_POINTS_LAYOUT),
              entries: [
                { binding: 0, resource: { buffer: occluderBuffer } },
                { binding: 1, resource: frame.depth.view },
                { binding: 2, resource: { buffer: uniformBuffer } },
                { binding: 3, resource: { buffer: profileBuffer } },
              ],
            }),
          };
        }
        return cached.group;
      },
      destroy(): void {
        occluderBuffer.destroy();
        uniformBuffer.destroy();
      },
    };
  }

  function writeUniforms(buffer: GPUBuffer, frame: SatellitePointFrame, sizePx: number): void {
    const o = SATELLITE_UNIFORM_OFFSETS;
    const u = uniformScratch;
    const m = frame.temeToWorld;
    u.set(frame.vp, o.viewProj / 4);
    u.set(frame.viewportPx, o.viewportPx / 4);
    u[o.pxPerRad / 4] = frame.pxPerRad;
    u.set(frame.earthKm, o.earthKm / 4);
    u[o.dtSec / 4] = (frame.simMs - sweep!.simMs) / 1000;
    u.set(m.slice(0, 3), o.temeToWorld0 / 4);
    u.set(m.slice(3, 6), o.temeToWorld1 / 4);
    u.set(m.slice(6, 9), o.temeToWorld2 / 4);
    u[o.opacity / 4] = frame.opacity;
    u.set(frame.classOpacity, o.classOpacity / 4);
    u[o.sizePx / 4] = sizePx;
    u.set(frame.sunDir, o.sunDir / 4);
    u[o.ambient / 4] = frame.ambient;
    device.queue.writeBuffer(buffer, 0, u);
  }

  function writeProfiles(table: Float32Array): void {
    device.queue.writeBuffer(profileBuffer, 0, table);
  }

  function upload(next: SatelliteSweep, classCode: Uint8Array, profileCode: Uint8Array): void {
    const n = next.valid.length;
    let live = 0;
    for (let k = 0; k < n; k++) live += next.valid[k]!;
    const floats = new Float32Array((Math.max(live, 1) * SATELLITE_INSTANCE_STRIDE) / 4);
    const words = new Uint32Array(floats.buffer);
    let at = 0;
    for (let k = 0; k < n; k++) {
      if (next.valid[k] === 0) continue;
      floats.set(next.posKm.subarray(3 * k, 3 * k + 3), at);
      floats.set(next.velKmS.subarray(3 * k, 3 * k + 3), at + 3);
      words[at + 6] = k;
      words[at + 7] = classCode[k]!;
      words[at + 8] = profileCode[k]!;
      at += SATELLITE_INSTANCE_STRIDE / 4;
    }
    if (instanceBuffer === null || instanceBuffer.size < floats.byteLength) {
      instanceBuffer?.destroy();
      instanceBuffer = device.createBuffer({
        label: 'satellite-points-instances',
        size: floats.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    device.queue.writeBuffer(instanceBuffer, 0, floats);
    instanceCount = live;
    sweep = next;
  }

  function clear(): void {
    instanceBuffer?.destroy();
    instanceBuffer = null;
    instanceCount = 0;
    sweep = null;
  }

  function record(
    pass: GPURenderPassEncoder,
    frame: SatellitePointFrame,
    binding: ReturnType<typeof createBinding>,
    target: RenderPipelineSpec,
  ): void {
    if (instanceBuffer === null || sweep === null || instanceCount === 0) return;
    pass.setPipeline(pipeline(device, target));
    pass.setBindGroup(0, binding.bind(frame));
    pass.setVertexBuffer(0, instanceBuffer);
    pass.draw(6, instanceCount);
  }

  function destroy(): void {
    clear();
    drawBinding.destroy();
    pickBinding.destroy();
    profileBuffer.destroy();
  }

  const renderer: SatellitePointRenderer = {
    label: 'satellitePointRenderer',
    upload,
    writeProfiles,
    uploaded: () => sweep,
    clear,
    draw: (pass, frame) => record(pass, frame, drawBinding, spec),
    drawPick: (pass, frame) => record(pass, frame, pickBinding, SATELLITE_POINT_PICK_PIPELINE),
    pipelineSpecs: [spec],
    pick: rendererFacet('satellitePointRendererPick', [SATELLITE_POINT_PICK_PIPELINE]),
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
