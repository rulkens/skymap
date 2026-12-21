import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { createResource } from '../../../../../services/gpu/resources/createResource';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereBundle } from '../../@types/AtmosphereBundle';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ATMOSPHERE_PARAMS } from '../../data/atmosphereParams';
import {
  ATMOSPHERE_UNIFORMS_LAYOUT,
  SCATTERING_PARAMS_LAYOUT,
  SHELL_DEPTH_FRAME_LAYOUT,
  SKY_VIEW_PARAMS_LAYOUT,
} from '../../data/atmosphereStructLayouts';
import { MULTI_SCATTER_LUT_SIZE, TRANSMITTANCE_LUT_SIZE } from '../../data/lutSizes';
import { MULTI_SCATTER_LAYOUT } from '../../render/layouts/multiScatterLayout';
import { TRANSMITTANCE_LAYOUT } from '../../render/layouts/transmittanceLayout';
import { aerialApplyEntries } from './aerialApplyEntries';
import { aerialBakeGroup } from './aerialBakeGroup';
import { createAtmosphereLut } from './createAtmosphereLut';
import { scatteringParamsValues } from './scatteringParamsValues';
import { skyViewBindGroup } from './skyViewBindGroup';

/**
 * The body's bundle, built on first ask. An id with no `ATMOSPHERE_PARAMS` row is a programming
 * error (`ATMOSPHERE_BODIES` ids come from the same table), so it throws.
 */
export function ensureAtmosphereBundle(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
): AtmosphereBundle {
  const { device, resources } = atmosphere;
  const known = resources.bundles.get(bodyId);
  if (known !== undefined) return known;
  const params = ATMOSPHERE_PARAMS[bodyId];
  if (params === undefined) throw new Error(`atmosphere: unknown body id '${bodyId}'`);

  const buffer = (name: string, bytes: number) =>
    createResource(device, uniformBuffer(`atmosphere-${name}-${bodyId}`, bytes));
  const transmittanceTex = createAtmosphereLut(
    device,
    `atmosphere-transmittance-lut-${bodyId}`,
    TRANSMITTANCE_LUT_SIZE,
  );
  const multiScatterTex = createAtmosphereLut(
    device,
    `atmosphere-multiscatter-lut-${bodyId}`,
    MULTI_SCATTER_LUT_SIZE,
  );
  const skyViewTex = createAtmosphereLut(
    device,
    `atmosphere-skyview-lut-${bodyId}`,
    resources.skyViewLut.size,
  );
  const scatteringBuffer = buffer('scattering-params', SCATTERING_PARAMS_LAYOUT.size);
  const scattering = new Float32Array(SCATTERING_PARAMS_LAYOUT.size / 4);
  writeUniforms(SCATTERING_PARAMS_LAYOUT, scattering, scatteringParamsValues(params));
  device.queue.writeBuffer(scatteringBuffer, 0, scattering);

  const transmittanceView = transmittanceTex.createView();
  const multiScatterView = multiScatterTex.createView();
  const parts: Omit<AtmosphereBundle, 'aerial' | 'skyViewBindGroup'> = {
    transmittanceTex,
    multiScatterTex,
    skyViewTex,
    ringTexture: null,
    baked: false,
    scatteringBuffer,
    skyViewParamsBuffer: buffer('skyview-params', SKY_VIEW_PARAMS_LAYOUT.size),
    shellUniformBuffer: buffer('shell-uniform', ATMOSPHERE_UNIFORMS_LAYOUT.size),
    depthFrameBuffer: buffer('shell-depth-frame', SHELL_DEPTH_FRAME_LAYOUT.size),
    transmittanceBindGroup: device.createBindGroup({
      label: `atmosphere-transmittance-bg-${bodyId}`,
      layout: bindGroupLayout(device, TRANSMITTANCE_LAYOUT),
      entries: [
        { binding: 0, resource: { buffer: scatteringBuffer } },
        { binding: 1, resource: transmittanceView },
      ],
    }),
    multiScatterBindGroup: device.createBindGroup({
      label: `atmosphere-multiscatter-bg-${bodyId}`,
      layout: bindGroupLayout(device, MULTI_SCATTER_LAYOUT),
      entries: [
        { binding: 0, resource: { buffer: scatteringBuffer } },
        { binding: 1, resource: transmittanceView },
        { binding: 2, resource: resources.sampler },
        { binding: 3, resource: multiScatterView },
      ],
    }),
    skyViewBaked: null,
    shellBindGroup: null,
    shellDepthView: null,
    probeUniformBuffer: buffer('probe-shell-uniform', ATMOSPHERE_UNIFORMS_LAYOUT.size),
    probeDepthFrameBuffer: buffer('probe-shell-depth-frame', SHELL_DEPTH_FRAME_LAYOUT.size),
    probeBindGroup: null,
    probeDepthView: null,
  };
  const bundle: AtmosphereBundle = {
    ...parts,
    skyViewBindGroup: skyViewBindGroup(atmosphere, bodyId, parts),
    aerial: {
      bakeGroup: aerialBakeGroup(atmosphere, bodyId, parts),
      applyEntries: aerialApplyEntries(atmosphere, parts),
      applyGroup: null,
      probeSkyUniformBuffer: buffer('probe-sky-uniforms', ATMOSPHERE_UNIFORMS_LAYOUT.size),
      probeSkyGroup: null,
    },
  };
  resources.bundles.set(bodyId, bundle);
  return bundle;
}
