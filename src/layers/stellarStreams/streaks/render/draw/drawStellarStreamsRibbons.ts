import type { Ready } from '../../../../../@types/rendering/Ready';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { packPickWord } from '../../../../../data/selectionEncoding';
import { writeCameraPrefix } from '../../../../../services/gpu/lib/cameraUniforms';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { StellarStreamMeta } from '../../../catalog/@types/StellarStreamMeta';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { STELLAR_STREAM_RIBBON_RECORD_LANES } from '../../data/stellarStreamRibbonRecord.constants';
import { RIBBON_EYE_F32, RIBBON_PICK_BASE_F32 } from '../../data/stellarStreamsRibbonPickUniforms';
import { stellarStreamRibbons } from '../../utils/stellarStreamRibbons';
import { STELLAR_STREAMS_RIBBON_PICK_LAYOUT } from '../layouts/stellarStreamsRibbonPickLayout';

/**
 * Stamp every stream's ribbon into the NEAR0 pick target, or only `focusedStream`'s run (-1 =
 * all). `meta` is the slot's committed value the segment buffer was built from; `pickCode` is
 * the streams', packed into every stamp.
 */
export function drawStellarStreamsRibbons(
  pass: GPURenderPassEncoder,
  ribbons: Ready<StellarStreamsRibbonPickDef>,
  meta: readonly StellarStreamMeta[],
  rebasedVp: Float32Array,
  viewportPx: Readonly<Vec2>,
  pxPerRad: number,
  eye: Readonly<Vec3>,
  focusedStream: number,
  pickCode: number,
): void {
  const { device, pipelines, resources } = ribbons;
  const { segments, scratch, uniforms } = resources;
  const segmentCount = segments.current
    ? segments.current.size / (STELLAR_STREAM_RIBBON_RECORD_LANES * 4)
    : 0;
  const run =
    focusedStream < 0
      ? { first: 0, count: segmentCount }
      : stellarStreamRibbons(meta).ranges[focusedStream];
  if (segments.current === null || run === undefined || run.count === 0) return;

  writeCameraPrefix(scratch.f32, rebasedVp, viewportPx, pxPerRad);
  scratch.f32.set(eye, RIBBON_EYE_F32);
  scratch.u32[RIBBON_PICK_BASE_F32] = packPickWord(pickCode, 0);
  device.queue.writeBuffer(uniforms, 0, scratch.f32);

  pass.setPipeline(pipelines.ribbons);
  pass.setVertexBuffer(0, segments.current);
  pass.setBindGroup(0, cachedBindGroup(device, STELLAR_STREAMS_RIBBON_PICK_LAYOUT, uniforms));
  pass.draw(4, run.count, 0, run.first);
}
