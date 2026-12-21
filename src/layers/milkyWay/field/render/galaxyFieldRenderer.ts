/**
 * galaxyFieldRenderer: the v2 analytic field's draw as a value. Allocates only the five small
 * header uniforms and two one-record component buffers; the bigger memory lives with the ISM
 * and volume renderers and is filled by jobs when the field first shows.
 */
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import type { GalaxyFieldRenderer } from '../@types/GalaxyFieldRenderer';
import { FIELD_COMPONENT_FLOATS } from '../header/utils/packFieldUniforms';
import { DUST_MAP_SAMPLER } from './samplers/dustMapSampler';
import { FIELD_UNIFORMS } from './uniforms/fieldUniforms';
import { dustMapPipeline } from './pipelines/dustMapPipeline';
import { dustPresentPipeline } from './pipelines/dustPresentPipeline';
import { dustTransmitPipeline } from './pipelines/dustTransmitPipeline';
import { fieldSplatPipeline } from './pipelines/fieldSplatPipeline';
import { hiiErosionPipeline } from './pipelines/hiiErosionPipeline';
import { hiiExtrasPipeline } from './pipelines/hiiExtrasPipeline';
import { hiiYoungPipeline } from './pipelines/hiiYoungPipeline';

export function createGalaxyFieldRenderer(
  device: GPUDevice,
  formats: { readonly hdrFormat: GPUTextureFormat; readonly dustMapFormat: GPUTextureFormat },
): GalaxyFieldRenderer {
  const { hdrFormat, dustMapFormat } = formats;
  return createRenderer(
    device,
    rendererDef({
      label: 'galaxyField',
      pipelines: {
        fieldSplat: fieldSplatPipeline(hdrFormat),
        hiiYoung: hiiYoungPipeline(hdrFormat),
        hiiErosion: hiiErosionPipeline(hdrFormat),
        hiiExtras: hiiExtrasPipeline(hdrFormat),
        dustMap: dustMapPipeline(dustMapFormat),
        dustTransmit: dustTransmitPipeline(dustMapFormat),
        dustPresent: dustPresentPipeline(hdrFormat),
      },
      resources: {
        fieldUniforms: uniformBuffer('galaxy:fieldUniforms', FIELD_UNIFORMS.size),
        hiiUniforms: uniformBuffer('galaxy:hiiUniforms', FIELD_UNIFORMS.size),
        shellsUniforms: uniformBuffer('galaxy:hiiTierUniforms:shells', FIELD_UNIFORMS.size),
        youngUniforms: uniformBuffer('galaxy:hiiTierUniforms:young', FIELD_UNIFORMS.size),
        digUniforms: uniformBuffer('galaxy:hiiTierUniforms:dig', FIELD_UNIFORMS.size),
        fieldComps: bufferSlot(
          'galaxy:fieldComps',
          GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
          FIELD_COMPONENT_FLOATS * 4,
        ),
        hiiComps: bufferSlot(
          'galaxy:hiiComps',
          GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
          FIELD_COMPONENT_FLOATS * 4,
        ),
        dustMapSampler: DUST_MAP_SAMPLER,
      },
    }),
  );
}
