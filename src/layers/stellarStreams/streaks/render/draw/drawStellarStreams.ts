import type { Ready } from '../../../../../@types/rendering/Ready';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import type { StellarStreamsFocus } from '../../@types/StellarStreamsFocus';
import type { StellarStreamsLook } from '../../@types/StellarStreamsLook';
import { writeCameraPrefix } from '../../../../../services/gpu/lib/cameraUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { STELLAR_STREAMS_RECORD_F32 } from '../../../catalog/data/stellarStreamsFormat.constants';
import {
  STREAMS_EYE_F32,
  STREAMS_FLOW_F32,
  STREAMS_FOCUSED_STREAM_F32,
  STREAMS_FOCUS_BOOST_F32,
  STREAMS_INTENSITY_F32,
  STREAMS_MIN_PX_F32,
  STREAMS_RECEDE_F32,
  STREAMS_SIZE_SCALE_F32,
  STREAMS_STRETCH_F32,
  STREAMS_TIME_SEC_F32,
} from '../../data/stellarStreamsUniforms';
import { STELLAR_STREAMS_LAYOUT } from '../layouts/stellarStreamsLayout';

/**
 * Draw one look: `which` names its uniform block, so both looks can draw in one submit. `opacity`
 * multiplies the look's intensity (the handed fade); a product of 0 draws nothing.
 */
export function drawStellarStreams(
  pass: GPURenderPassEncoder,
  streams: Ready<StellarStreamsDef>,
  which: 'streak' | 'haze',
  rebasedVp: Float32Array,
  viewportPx: Readonly<Vec2>,
  pxPerRad: number,
  eye: Readonly<Vec3>,
  timeSec: number,
  look: StellarStreamsLook,
  opacity: number,
  focus: StellarStreamsFocus,
): void {
  const { device, pipelines, resources } = streams;
  const { particles, scratch } = resources;
  const intensity = look.intensity * opacity;
  if (particles.current === null || intensity <= 0) return;

  scratch.fill(0);
  writeCameraPrefix(scratch, rebasedVp, viewportPx, pxPerRad);
  scratch.set(eye, STREAMS_EYE_F32);
  scratch[STREAMS_INTENSITY_F32] = intensity;
  scratch[STREAMS_SIZE_SCALE_F32] = look.sizeScale;
  scratch[STREAMS_STRETCH_F32] = look.stretch;
  scratch[STREAMS_MIN_PX_F32] = look.minPx;
  scratch[STREAMS_TIME_SEC_F32] = timeSec;
  scratch[STREAMS_FLOW_F32] = look.flow;
  scratch[STREAMS_FOCUSED_STREAM_F32] = focus.focusedStream;
  scratch[STREAMS_RECEDE_F32] = focus.recede;
  scratch[STREAMS_FOCUS_BOOST_F32] = focus.focusBoost;
  const uniforms = which === 'streak' ? resources.streakUniforms : resources.hazeUniforms;
  device.queue.writeBuffer(uniforms, 0, scratch);

  pass.setPipeline(pipelines.streaks);
  pass.setVertexBuffer(0, particles.current);
  pass.setBindGroup(0, cachedBindGroup(device, STELLAR_STREAMS_LAYOUT, uniforms));
  pass.draw(4, particles.current.size / (STELLAR_STREAMS_RECORD_F32 * 4));
}
