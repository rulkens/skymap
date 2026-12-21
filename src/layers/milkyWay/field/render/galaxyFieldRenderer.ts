/**
 * galaxyFieldRenderer: the v2 analytic field's draw as a value. Allocates only the five small
 * header uniforms and two one-record component buffers; the bigger memory lives with the ISM
 * and volume renderers and is filled by jobs when the field first shows.
 */
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { growableBuffer } from '../../../../services/gpu/resources/growableBuffer';
import { samplerSpec } from '../../../../services/gpu/resources/samplerSpec';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import type { GalaxyFieldRenderer } from '../@types/GalaxyFieldRenderer';
import {
  FIELD_COMPONENT_FLOATS,
  FIELD_HEADER_BUFFER_SIZE,
  FIELD_HEADER_FLOATS,
} from '../header/utils/packFieldUniforms';
import { dustMapPipeline } from './pipelines/dustMapPipeline';
import { dustPresentPipeline } from './pipelines/dustPresentPipeline';
import { dustTransmitPipeline } from './pipelines/dustTransmitPipeline';
import { fieldSplatPipeline } from './pipelines/fieldSplatPipeline';
import { hiiErosionPipeline } from './pipelines/hiiErosionPipeline';
import { hiiExtrasPipeline } from './pipelines/hiiExtrasPipeline';
import { hiiYoungPipeline } from './pipelines/hiiYoungPipeline';

/** A plain filtering sampler: the UV it is fed is always inside [0,1], so no wrap mode matters. rgba16float is filterable in WebGPU core. */
const DUST_MAP_SAMPLER = samplerSpec('galaxy:dustMapSampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});

const RECORD_BYTES = FIELD_COMPONENT_FLOATS * 4;
const COPY_SRC = GPUBufferUsage.COPY_SRC;

export function createGalaxyFieldRenderer(
  device: GPUDevice,
  formats: { readonly hdrFormat: GPUTextureFormat; readonly dustMapFormat: GPUTextureFormat },
): GalaxyFieldRenderer {
  const { hdrFormat, dustMapFormat } = formats;
  return createRenderer(
    device,
    rendererDef({
      label: 'galaxyField',
      specs: {
        fieldSplat: fieldSplatPipeline(hdrFormat),
        hiiYoung: hiiYoungPipeline(hdrFormat),
        hiiErosion: hiiErosionPipeline(hdrFormat),
        hiiExtras: hiiExtrasPipeline(hdrFormat),
        dustMap: dustMapPipeline(dustMapFormat),
        dustTransmit: dustTransmitPipeline(dustMapFormat),
        dustPresent: dustPresentPipeline(hdrFormat),
      },
      resources: {
        fieldUniforms: uniformBuffer('galaxy:fieldUniforms', FIELD_HEADER_BUFFER_SIZE),
        hiiUniforms: uniformBuffer('galaxy:hiiUniforms', FIELD_HEADER_BUFFER_SIZE),
        shellsUniforms: uniformBuffer('galaxy:hiiTierUniforms:shells', FIELD_HEADER_BUFFER_SIZE),
        youngUniforms: uniformBuffer('galaxy:hiiTierUniforms:young', FIELD_HEADER_BUFFER_SIZE),
        digUniforms: uniformBuffer('galaxy:hiiTierUniforms:dig', FIELD_HEADER_BUFFER_SIZE),
        fieldComps: growableBuffer('galaxy:fieldComps', RECORD_BYTES, COPY_SRC),
        hiiComps: growableBuffer('galaxy:hiiComps', RECORD_BYTES, COPY_SRC),
        dustMapSampler: DUST_MAP_SAMPLER,
        headerScratch: scratch('galaxy:headerScratch', () => new Float32Array(FIELD_HEADER_FLOATS)),
      },
    }),
  );
}
