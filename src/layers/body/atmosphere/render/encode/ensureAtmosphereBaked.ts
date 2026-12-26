import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import { resourcesFor } from '../../../../../services/gpu/resources/resourcesFor';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ATMOSPHERE_PARAMS } from '../../../../../data/atmosphere/atmosphereParams';
import { SCATTERING_PARAMS_LAYOUT } from '../../data/atmosphereStructLayouts.constants';
import {
  LUT_WORKGROUP_SIZE,
  TRANSMITTANCE_LUT_SIZE,
} from '../../../../../data/atmosphere/atmosphereLut.constants';
import { MULTI_SCATTER_LUT_SIZE } from '../../data/lutSizes.constants';
import { scatteringParamsValues } from '../../../../../utils/atmosphere/scatteringParamsValues';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { MULTI_SCATTER_LAYOUT } from '../layouts/multiScatterLayout';
import { TRANSMITTANCE_LAYOUT } from '../layouts/transmittanceLayout';

/**
 * Makes body `bodyId`'s atmosphere resources and encodes its transmittance and multi-scatter
 * bakes, the first time it is asked for; nothing after. Every encode that reads the body's LUTs
 * calls it FIRST on its own encoder, before any pass it opens: pass order supplies the barrier,
 * so the LUTs are valid the same frame. A body no encode asks for is never baked, and draws
 * skip a body that has not been.
 */
export const ensureAtmosphereBaked: EncodeFn<AtmosphereDef, [bodyId: string]> = (
  encoder,
  atmosphere,
  bodyId,
) => {
  const { device, pipelines, resources } = atmosphere;
  if (resources.bodies.cache.has(bodyId)) return;
  const params = ATMOSPHERE_PARAMS[bodyId];
  // Every `ATMOSPHERE_BODIES` id has a params row, so a miss here is a bug.
  if (params === undefined) throw new Error(`atmosphere: unknown body id '${bodyId}'`);

  const body = resourcesFor(device, resources.bodies, bodyId);
  // The sky-view LUT holds no bake yet: a NaN never equals the first record.
  body.skyViewRecord.fill(NaN);
  writeUniformBuffer(
    device,
    body.scattering,
    SCATTERING_PARAMS_LAYOUT,
    scatteringParamsValues(params),
  );

  const transmittancePass = encoder.beginComputePass({ label: 'atmosphere-transmittance-pass' });
  transmittancePass.setPipeline(pipelines.transmittance);
  transmittancePass.setBindGroup(
    0,
    bindGroup(device, TRANSMITTANCE_LAYOUT, {
      params: body.scattering,
      outTex: body.transmittanceLut,
    }),
  );
  transmittancePass.dispatchWorkgroups(
    Math.ceil(TRANSMITTANCE_LUT_SIZE[0] / LUT_WORKGROUP_SIZE),
    Math.ceil(TRANSMITTANCE_LUT_SIZE[1] / LUT_WORKGROUP_SIZE),
  );
  transmittancePass.end();

  // The pass boundary is the barrier between the two: multi-scatter samples transmittance.
  const multiScatterPass = encoder.beginComputePass({ label: 'atmosphere-multiscatter-pass' });
  multiScatterPass.setPipeline(pipelines.multiScatter);
  multiScatterPass.setBindGroup(
    0,
    bindGroup(device, MULTI_SCATTER_LAYOUT, {
      params: body.scattering,
      transmittanceLut: body.transmittanceLut,
      lutSamp: resources.sampler,
      outTex: body.multiScatterLut,
    }),
  );
  multiScatterPass.dispatchWorkgroups(MULTI_SCATTER_LUT_SIZE[0], MULTI_SCATTER_LUT_SIZE[1]);
  multiScatterPass.end();
};
