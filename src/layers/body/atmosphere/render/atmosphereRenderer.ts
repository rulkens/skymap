/**
 * atmosphereRenderer: every atmosphere pipeline as ONE renderer: the three LUT bakes
 * (transmittance 256x64 and multi-scatter 32x32 per body, sky-view 192x108 re-baked when
 * its record moves), the shell's MULTIPLY then ADD draws (`shell/fragment.wesl` says why
 * one alpha cannot do it), the froxel bake and apply for a camera inside the shell, and the
 * probe-face twins. Rows declare it whole. Per-body LUTs, uniform buffers and bind groups
 * live in `resources.bodies`, made when its LUTs first bake (`ensureAtmosphereBaked`).
 */

import type { AtmosphereRenderer } from '../@types/AtmosphereRenderer';
import type { AtmosphereRendererOptions } from '../@types/AtmosphereRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { keyed } from '../../../../services/gpu/resources/keyed';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { DUAL_SOURCE_FEATURE } from '../../../../data/rendering/dualSourceBlend';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import { ATMOSPHERE_LUT_SAMPLER } from '../data/atmosphereLutSampler';
import { ATMOSPHERE_MESH_RINGS, ATMOSPHERE_MESH_SEGMENTS } from '../data/atmosphereMeshResolution';
import {
  ATMOSPHERE_UNIFORMS_LAYOUT,
  SCATTERING_PARAMS_LAYOUT,
  SHELL_DEPTH_FRAME_LAYOUT,
  SKY_VIEW_PARAMS_LAYOUT,
} from '../data/atmosphereStructLayouts';
import {
  MULTI_SCATTER_LUT_SIZE,
  SKY_VIEW_LUT_SIZE,
  TRANSMITTANCE_LUT_SIZE,
} from '../data/lutSizes';
import { aerialApplyAddPipeline } from './pipelines/aerialApplyAddPipeline';
import { aerialApplyPipeline } from './pipelines/aerialApplyPipeline';
import { aerialBakePipeline } from './pipelines/aerialBakePipeline';
import { multiScatterPipeline } from './pipelines/multiScatterPipeline';
import { probeShellAddPipeline } from './pipelines/probeShellAddPipeline';
import { probeShellMultiplyPipeline } from './pipelines/probeShellMultiplyPipeline';
import { probeSkyAddPipeline } from './pipelines/probeSkyAddPipeline';
import { probeSkyMultiplyPipeline } from './pipelines/probeSkyMultiplyPipeline';
import { shellAddPipeline } from './pipelines/shellAddPipeline';
import { shellPipeline } from './pipelines/shellPipeline';
import { skyViewPipeline } from './pipelines/skyViewPipeline';
import { transmittancePipeline } from './pipelines/transmittancePipeline';
import { FROXEL_VOLUME_TEXTURE } from './textures/froxelVolumeTexture';
import { lutTexture } from './textures/lutTexture';
import { RING_PLACEHOLDER_TEXTURE } from './textures/ringPlaceholderTexture';

export function createAtmosphereRenderer(
  device: GPUDevice,
  opts: AtmosphereRendererOptions,
): AtmosphereRenderer {
  const mesh = uvSphereMesh(ATMOSPHERE_MESH_SEGMENTS, ATMOSPHERE_MESH_RINGS);
  // One draw where the device blends two sources, so the shader runs once per pixel, not twice.
  const pipelineOpts = {
    targetFormat: opts.targetFormat,
    dualSource: device.features.has(DUAL_SOURCE_FEATURE),
  };
  return createRenderer(
    device,
    rendererDef({
      label: 'atmosphere',
      specs: {
        transmittance: transmittancePipeline(),
        multiScatter: multiScatterPipeline(),
        skyView: skyViewPipeline(),
        aerialBake: aerialBakePipeline(),
        shell: shellPipeline(pipelineOpts),
        shellAdd: shellAddPipeline(pipelineOpts),
        probeShellMultiply: probeShellMultiplyPipeline(pipelineOpts),
        probeShellAdd: probeShellAddPipeline(pipelineOpts),
        aerialApply: aerialApplyPipeline(pipelineOpts),
        aerialApplyAdd: aerialApplyAddPipeline(pipelineOpts),
        probeSkyMultiply: probeSkyMultiplyPipeline(pipelineOpts),
        probeSkyAdd: probeSkyAddPipeline(pipelineOpts),
      },
      resources: {
        sampler: ATMOSPHERE_LUT_SAMPLER,
        mesh: meshBuffers('atmosphere', [mesh.positions], mesh.indices),
        placeholderRing: textureSpec('atmosphere-placeholder-ring', RING_PLACEHOLDER_TEXTURE),
        froxelInScatter: textureSpec('atmosphere-froxel-inscatter', FROXEL_VOLUME_TEXTURE),
        froxelTransmittance: textureSpec('atmosphere-froxel-transmittance', FROXEL_VOLUME_TEXTURE),
        bodies: keyed('atmosphere-body', (bodyId) => ({
          scattering: uniformBuffer(
            `atmosphere-scattering-${bodyId}`,
            SCATTERING_PARAMS_LAYOUT.size,
          ),
          skyViewParams: uniformBuffer(
            `atmosphere-skyview-params-${bodyId}`,
            SKY_VIEW_PARAMS_LAYOUT.size,
          ),
          shell: uniformBuffer(`atmosphere-shell-${bodyId}`, ATMOSPHERE_UNIFORMS_LAYOUT.size),
          shellDepthFrame: uniformBuffer(
            `atmosphere-shell-depth-frame-${bodyId}`,
            SHELL_DEPTH_FRAME_LAYOUT.size,
          ),
          probeShell: uniformBuffer(
            `atmosphere-probe-shell-${bodyId}`,
            ATMOSPHERE_UNIFORMS_LAYOUT.size,
          ),
          probeDepthFrame: uniformBuffer(
            `atmosphere-probe-depth-frame-${bodyId}`,
            SHELL_DEPTH_FRAME_LAYOUT.size,
          ),
          probeSky: uniformBuffer(
            `atmosphere-probe-sky-${bodyId}`,
            ATMOSPHERE_UNIFORMS_LAYOUT.size,
          ),
          transmittanceLut: lutTexture(
            `atmosphere-transmittance-lut-${bodyId}`,
            TRANSMITTANCE_LUT_SIZE,
          ),
          multiScatterLut: lutTexture(
            `atmosphere-multiscatter-lut-${bodyId}`,
            MULTI_SCATTER_LUT_SIZE,
          ),
          skyViewLut: lutTexture(`atmosphere-skyview-lut-${bodyId}`, SKY_VIEW_LUT_SIZE),
          skyViewRecord: scratch(`atmosphere-skyview-record-${bodyId}`, { floats: 4 }),
        })),
        rings: keyed('atmosphere-ring', (bodyId) => ({
          strip: textureSpec(`atmosphere-ring-${bodyId}`, RING_PLACEHOLDER_TEXTURE),
        })),
        uniformScratch: scratch('atmosphere-uniform-scratch', {
          floats: ATMOSPHERE_UNIFORMS_LAYOUT.size / 4,
        }),
        depthFrameScratch: scratch('atmosphere-depth-frame-scratch', {
          floats: SHELL_DEPTH_FRAME_LAYOUT.size / 4,
        }),
        skyViewScratch: scratch('atmosphere-skyview-scratch', {
          floats: SKY_VIEW_PARAMS_LAYOUT.size / 4,
        }),
      },
    }),
  );
}
