/**
 * stellarStreamsRibbonPickRenderer: the streams' pick, static ribbons along each stream's
 * centreline, one instanced quad per segment out of a small buffer built from the meta. Segments
 * are grouped by stream, so a focus draws its stream's run alone.
 */

import type { StellarStreamsRibbonPickRenderer } from '../@types/StellarStreamsRibbonPickRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { STELLAR_STREAMS_RIBBON_PICK_UNIFORMS } from './uniforms/stellarStreamsRibbonPickUniforms';
import { stellarStreamsRibbonPickPipeline } from './pipelines/stellarStreamsRibbonPickPipeline';

export function createStellarStreamsRibbonPickRenderer(
  device: GPUDevice,
): StellarStreamsRibbonPickRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'stellarStreamsRibbonPick',
      pipelines: { ribbons: stellarStreamsRibbonPickPipeline() },
      resources: {
        uniforms: uniformBuffer(
          'stellar-streams-ribbon-pick-uniforms',
          STELLAR_STREAMS_RIBBON_PICK_UNIFORMS.size,
        ),
        segments: bufferSlot('stellar-streams-ribbon-segments', GPUBufferUsage.VERTEX),
      },
    }),
  );
}
