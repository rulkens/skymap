/**
 * StellarStreamsRibbonPickRenderer — the streams' pick: static ribbons along each stream's
 * centreline (`stellarStreams/ribbonPick/`), one instanced quad per segment out of a small
 * buffer built from the meta, into the NEAR0 pick target (r32uint, no blend; its depth attachment's format).
 * Segments are grouped by stream, so a focus draws its stream's run alone.
 */

import type { StellarStreamsRibbonPickRenderer } from '../@types/StellarStreamsRibbonPickRenderer';
import type { StellarStreamRibbons } from '../@types/StellarStreamRibbons';

import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  STELLAR_STREAMS_RIBBON_PICK_LAYOUT,
  STELLAR_STREAMS_RIBBON_PICK_PIPELINE,
} from './stellarStreamsRibbonPickPipelines';
import {
  CAMERA_UNIFORM_BYTES,
  writeCameraPrefix,
} from '../../../../services/gpu/lib/cameraUniforms';
import { packPickWord } from '../../../../data/selectionEncoding';
import { STELLAR_STREAMS_PICK_MIN_ACROSS_PX } from '../data/stellarStreamsPickMinAcrossPx.constants';
import { STELLAR_STREAM_RIBBON_RECORD_LANES } from '../data/stellarStreamRibbonRecord.constants';
import { stellarStreamRibbons } from '../utils/stellarStreamRibbons';

// The WGSL struct's 100 bytes rounded up to its 16-byte alignment.
const UNIFORMS_BYTES = 112;
// 4-byte slots after the camera prefix; `Uniforms` in ribbonPick/io.wesl must agree.
const EYE = CAMERA_UNIFORM_BYTES / 4;
const MIN_HALF_WIDTH_PX = EYE + 3;
const PICK_BASE = EYE + 4;

export function createStellarStreamsRibbonPickRenderer(
  device: GPUDevice,
  pickCode: number,
): StellarStreamsRibbonPickRenderer {
  const uniforms = device.createBuffer({
    label: 'stellar-streams-ribbon-pick-uniforms',
    size: UNIFORMS_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    label: 'stellar-streams-ribbon-pick-bg',
    layout: bindGroupLayout(device, STELLAR_STREAMS_RIBBON_PICK_LAYOUT),
    entries: [{ binding: 0, resource: { buffer: uniforms } }],
  });
  const scratch = new Float32Array(UNIFORMS_BYTES / 4);
  new Uint32Array(scratch.buffer)[PICK_BASE] = packPickWord(pickCode, 0);
  scratch[MIN_HALF_WIDTH_PX] = STELLAR_STREAMS_PICK_MIN_ACROSS_PX / 2;

  let segments: GPUBuffer | null = null;
  let ranges: StellarStreamRibbons['ranges'] = [];
  let segmentCount = 0;

  return {
    label: 'stellarStreamsRibbonPickRenderer',
    upload(meta) {
      const ribbons = stellarStreamRibbons(meta);
      segments?.destroy();
      segments = device.createBuffer({
        label: 'stellar-streams-ribbon-segments',
        size: ribbons.records.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(segments, 0, ribbons.records);
      ranges = ribbons.ranges;
      segmentCount = ribbons.records.byteLength / (STELLAR_STREAM_RIBBON_RECORD_LANES * 4);
    },
    clear() {
      segments?.destroy();
      segments = null;
    },
    draw(pass, rebasedVp, viewportPx, pxPerRad, eye, focusedStream) {
      const run = focusedStream < 0 ? { first: 0, count: segmentCount } : ranges[focusedStream];
      if (segments === null || run === undefined || run.count === 0) return;
      writeCameraPrefix(scratch, rebasedVp, viewportPx, pxPerRad);
      scratch.set(eye, EYE);
      device.queue.writeBuffer(uniforms, 0, scratch);
      pass.setPipeline(pipeline(device, STELLAR_STREAMS_RIBBON_PICK_PIPELINE));
      pass.setVertexBuffer(0, segments);
      pass.setBindGroup(0, bindGroup);
      pass.draw(4, run.count, 0, run.first);
    },
    pipelineSpecs: [STELLAR_STREAMS_RIBBON_PICK_PIPELINE],
    destroy() {
      segments?.destroy();
      uniforms.destroy();
    },
  };
}
