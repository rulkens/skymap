import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { AuroraBound } from '../../@types/AuroraBound';
import type { AuroraDef } from '../../@types/AuroraDef';
import type { AuroraUniformValues } from '../../@types/AuroraUniformValues';
import { AURORA_LAYOUT } from '../layouts/auroraLayout';
import { AURORA_LUT_SAMPLER } from '../samplers/auroraLutSampler';
import { AURORA_WRAP_SAMPLER } from '../../../band/render/samplers/auroraWrapSampler';
import { AURORA_UNIFORMS } from '../uniforms/auroraUniforms';

/** One fullscreen march through `bound.band`, into the open pass. */
export const drawAurora: DrawFn<AuroraDef, [values: AuroraUniformValues, bound: AuroraBound]> = (
  pass,
  aurora,
  values,
  bound,
) => {
  const { device, pipelines, resources } = aurora;
  writeUniformBuffer(device, resources.uniforms, AURORA_UNIFORMS, values);
  pass.setPipeline(pipelines.march);
  pass.setBindGroup(
    0,
    bindGroup(device, AURORA_LAYOUT, {
      aurora: resources.uniforms,
      sceneDepth: bound.sceneDepth,
      ovalTex: resources.oval,
      wrapSampler: sampler(device, AURORA_WRAP_SAMPLER),
      flipbook: resources.flipbook,
      profileTex: resources.profiles,
      lutSampler: sampler(device, AURORA_LUT_SAMPLER),
      transmittanceLut: resources.transmittanceLut,
      jitterMask: resources.jitterMask,
      bandTable: resources.bandTable,
      bandField: bound.band.field,
      bandFootprint: bound.band.footprint,
    }),
  );
  pass.draw(3, 1, 0, 0);
};
