/**
 * stellarStreamsRibbonPickRenderer: the streams' pick, static ribbons along each stream's
 * centreline, one instanced quad per segment out of a small buffer built from the meta. Segments
 * are grouped by stream, so a focus draws its stream's run alone.
 */

import type { StellarStreamsRibbonPickRenderer } from '../@types/StellarStreamsRibbonPickRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { STELLAR_STREAMS_PICK_MIN_ACROSS_PX } from '../data/stellarStreamsPickMinAcrossPx.constants';
import {
  RIBBON_MIN_HALF_WIDTH_PX_F32,
  STELLAR_STREAMS_RIBBON_PICK_UNIFORM_BYTES,
} from '../data/stellarStreamsRibbonPickUniforms';
import { stellarStreamsRibbonPickPipeline } from './pipelines/stellarStreamsRibbonPickPipeline';

export function createStellarStreamsRibbonPickRenderer(
  device: GPUDevice,
): StellarStreamsRibbonPickRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'stellarStreamsRibbonPick',
      specs: { ribbons: stellarStreamsRibbonPickPipeline() },
      resources: {
        uniforms: uniformBuffer(
          'stellar-streams-ribbon-pick-uniforms',
          STELLAR_STREAMS_RIBBON_PICK_UNIFORM_BYTES,
        ),
        scratch: scratch('stellar-streams-ribbon-pick-scratch', () => {
          const f32 = new Float32Array(STELLAR_STREAMS_RIBBON_PICK_UNIFORM_BYTES / 4);
          f32[RIBBON_MIN_HALF_WIDTH_PX_F32] = STELLAR_STREAMS_PICK_MIN_ACROSS_PX / 2;
          return { f32, u32: new Uint32Array(f32.buffer) };
        }),
        segments: dynamicBuffer('stellar-streams-ribbon-segments', GPUBufferUsage.VERTEX),
      },
    }),
  );
}
