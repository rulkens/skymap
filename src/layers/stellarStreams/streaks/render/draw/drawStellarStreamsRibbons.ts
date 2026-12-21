import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { packPickWord } from '../../../../../data/selectionEncoding';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { StellarStreamMeta } from '../../../catalog/@types/StellarStreamMeta';
import type { StellarStreamsRibbonPickDef } from '../../@types/StellarStreamsRibbonPickDef';
import { STELLAR_STREAMS_PICK_MIN_ACROSS_PX } from '../../data/stellarStreamsPickMinAcrossPx.constants';
import { STELLAR_STREAM_RIBBON_RECORD_LANES } from '../../data/stellarStreamRibbonRecord.constants';
import { STELLAR_STREAMS_RIBBON_PICK_UNIFORMS } from '../../data/stellarStreamsRibbonPickUniforms.constants';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { stellarStreamRibbons } from '../../utils/stellarStreamRibbons';
import { STELLAR_STREAMS_RIBBON_PICK_LAYOUT } from '../layouts/stellarStreamsRibbonPickLayout';

/**
 * Stamp every stream's ribbon into the NEAR0 pick target, or only `focusedStream`'s run (-1 =
 * all). `meta` is the slot's committed value the segment buffer was built from; `pickCode` is
 * the streams', packed into every stamp.
 */
export const drawStellarStreamsRibbons: DrawFn<
  StellarStreamsRibbonPickDef,
  [
    meta: readonly StellarStreamMeta[],
    rebasedVp: Float32Array,
    viewportPx: Readonly<Vec2>,
    pxPerRad: number,
    eye: Readonly<Vec3>,
    focusedStream: number,
    pickCode: number,
  ]
> = (pass, ribbons, meta, rebasedVp, viewportPx, pxPerRad, eye, focusedStream, pickCode) => {
  const { device, pipelines, resources } = ribbons;
  const { segments, uniforms } = resources;
  const segmentCount = segments.current
    ? segments.current.size / (STELLAR_STREAM_RIBBON_RECORD_LANES * 4)
    : 0;
  const run =
    focusedStream < 0
      ? { first: 0, count: segmentCount }
      : stellarStreamRibbons(meta).ranges[focusedStream];
  if (segments.current === null || run === undefined || run.count === 0) return;

  writeUniformBuffer(device, uniforms, STELLAR_STREAMS_RIBBON_PICK_UNIFORMS, {
    cam: { viewProj: rebasedVp, viewportPx, pxPerRad },
    eye,
    minHalfWidthPx: STELLAR_STREAMS_PICK_MIN_ACROSS_PX / 2,
    pickBase: packPickWord(pickCode, 0),
  });

  pass.setPipeline(pipelines.ribbons);
  pass.setVertexBuffer(0, segments.current);
  pass.setBindGroup(0, cachedBindGroup(device, STELLAR_STREAMS_RIBBON_PICK_LAYOUT, uniforms));
  pass.draw(4, run.count, 0, run.first);
};
