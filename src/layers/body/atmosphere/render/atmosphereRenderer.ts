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
import { ATMOSPHERE_LUT_SAMPLER } from './samplers/atmosphereLutSampler';
import {
  ATMOSPHERE_MESH_RINGS,
  ATMOSPHERE_MESH_SEGMENTS,
} from '../data/atmosphereMeshResolution.constants';
import {
  ATMOSPHERE_UNIFORMS_LAYOUT,
  SCATTERING_PARAMS_LAYOUT,
  SHELL_DEPTH_FRAME_LAYOUT,
  SKY_VIEW_PARAMS_LAYOUT,
} from '../data/atmosphereStructLayouts.constants';
import { MULTI_SCATTER_LUT_SIZE, SKY_VIEW_LUT_SIZE } from '../data/lutSizes.constants';
import { TRANSMITTANCE_LUT_SIZE } from '../../../../data/atmosphere/atmosphereLut.constants';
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

/**
 * atmosphereRenderer: every atmosphere pipeline as ONE renderer: the three LUT bakes
 * (transmittance 256x64 and multi-scatter 32x32 per body, sky-view 192x108 re-baked when
 * its record moves), the shell's MULTIPLY then ADD draws (`shell/fragment.wesl` says why
 * one alpha cannot do it), the froxel bake and apply for a camera inside the shell, and the
 * probe-face twins. Rows declare it whole. Per-body LUTs, uniform buffers and bind groups
 * live in `resources.bodies`, made when its LUTs first bake (`ensureAtmosphereBaked`).
 */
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
      pipelines: {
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
        mesh: meshBuffers({ positions: mesh.positions, indices: mesh.indices }),
        placeholderRing: textureSpec(RING_PLACEHOLDER_TEXTURE),
        froxelInScatter: textureSpec(FROXEL_VOLUME_TEXTURE),
        froxelTransmittance: textureSpec(FROXEL_VOLUME_TEXTURE),
        bodies: keyed((bodyId) => ({
          scattering: uniformBuffer(SCATTERING_PARAMS_LAYOUT.size),
          skyViewParams: uniformBuffer(SKY_VIEW_PARAMS_LAYOUT.size),
          shell: uniformBuffer(ATMOSPHERE_UNIFORMS_LAYOUT.size),
          shellDepthFrame: uniformBuffer(SHELL_DEPTH_FRAME_LAYOUT.size),
          probeShell: uniformBuffer(ATMOSPHERE_UNIFORMS_LAYOUT.size),
          probeDepthFrame: uniformBuffer(SHELL_DEPTH_FRAME_LAYOUT.size),
          probeSky: uniformBuffer(ATMOSPHERE_UNIFORMS_LAYOUT.size),
          transmittanceLut: lutTexture(TRANSMITTANCE_LUT_SIZE),
          multiScatterLut: lutTexture(MULTI_SCATTER_LUT_SIZE),
          skyViewLut: lutTexture(SKY_VIEW_LUT_SIZE),
          skyViewRecord: scratch({ floats: 4 }),
        })),
        rings: keyed((bodyId) => ({
          strip: textureSpec(RING_PLACEHOLDER_TEXTURE),
        })),
      },
    }),
  );
}
