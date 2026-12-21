import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { StellarStreamsDef } from '../../@types/StellarStreamsDef';
import type { StellarStreamsFocus } from '../../@types/StellarStreamsFocus';
import type { StellarStreamsLook } from '../../@types/StellarStreamsLook';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { STELLAR_STREAMS_RECORD_F32 } from '../../../catalog/data/stellarStreamsFormat.constants';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { STELLAR_STREAMS_UNIFORMS } from '../../data/stellarStreamsUniforms';
import { STELLAR_STREAMS_LAYOUT } from '../layouts/stellarStreamsLayout';

/**
 * Draw one look: `which` names its uniform block, so both looks can draw in one submit. `opacity`
 * multiplies the look's intensity (the handed fade); a product of 0 draws nothing.
 */
export const drawStellarStreams: DrawFn<
  StellarStreamsDef,
  [
    which: 'streak' | 'haze',
    rebasedVp: Float32Array,
    viewportPx: Readonly<Vec2>,
    pxPerRad: number,
    eye: Readonly<Vec3>,
    timeSec: number,
    look: StellarStreamsLook,
    opacity: number,
    focus: StellarStreamsFocus,
  ]
> = (pass, streams, which, rebasedVp, viewportPx, pxPerRad, eye, timeSec, look, opacity, focus) => {
  const { device, pipelines, resources } = streams;
  const { particles, scratch } = resources;
  const intensity = look.intensity * opacity;
  if (particles.current === null || intensity <= 0) return;

  writeUniforms(STELLAR_STREAMS_UNIFORMS, scratch, {
    cam: { viewProj: rebasedVp, viewportPx, pxPerRad },
    eye,
    intensity,
    sizeScale: look.sizeScale,
    stretch: look.stretch,
    minPx: look.minPx,
    timeSec,
    flow: look.flow,
    focusedStream: focus.focusedStream,
    recede: focus.recede,
    focusBoost: focus.focusBoost,
  });
  const uniforms = which === 'streak' ? resources.streakUniforms : resources.hazeUniforms;
  device.queue.writeBuffer(uniforms, 0, scratch);

  pass.setPipeline(pipelines.streaks);
  pass.setVertexBuffer(0, particles.current);
  pass.setBindGroup(0, cachedBindGroup(device, STELLAR_STREAMS_LAYOUT, uniforms));
  pass.draw(4, particles.current.size / (STELLAR_STREAMS_RECORD_F32 * 4));
};
