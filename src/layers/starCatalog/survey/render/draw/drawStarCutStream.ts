import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { AGG_DRAW_BYTE_OFFSET } from '../../../../../services/gpu/octree/octreeCutLayout';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import STAR_VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import { writeExtinctionKRgb } from '../../../../../utils/gpu/writeExtinctionKRgb';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { StarCatalogCutDrawArgs } from '../../../octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarCatalogDef } from '../../@types/StarCatalogDef';
import type { StarSurveyLedger } from '../../@types/StarSurveyLedger';
import { STAR_CAMERA_STRIDE_BYTES } from '../../data/starCameraStrideBytes.constants';
import { starCutDrawGroup } from '../../../octreeCut/utils/starCutDrawGroup';
import { starFocusUniforms } from '../../utils/starFocusUniforms';
import { starRecordsGroup } from '../../utils/gpu/starRecordsGroup';
import { STAR_CAMERA_LAYOUT } from '../layouts/starCameraLayout';
import { STAR_EXTINCTION_LAYOUT } from '../layouts/starExtinctionLayout';

const STAR_UNIFORMS = STAR_VERTEX.structs.StarUniforms.uniform;

/**
 * One stream of a source's GPU cut into a view, with one `drawIndirect`. Aggregates draw LINEAR
 * for `star-upsample` to knee; a capture face has no upsample pass, so its aggregates take the
 * knee'd pipeline. `args.extinction` null draws the plain pipeline, which has no extinction group.
 * A source whose cut has not run yet draws nothing.
 */
export const drawStarCutStream: DrawFn<
  StarCatalogDef,
  [surveys: StarSurveyLedger, args: StarCatalogCutDrawArgs]
> = (pass, star, surveys, args) => {
  const { device, pipelines, resources } = star;
  const entry = surveys.get(args.source);
  const gpu = resources.sources.cache.get(args.source);
  const fade = args.capture ? entry?.capture : entry?.live;
  const cut = args.capture ? resources.captureCuts.cache.get(args.source) : gpu;
  if (gpu === undefined || cut === undefined || fade == null || fade.lastMs === null) return;

  // Identical bytes for every source within one view slot, so the repeated write is idempotent.
  const camera = args.stream === 'leaf' ? resources.leafCamera : resources.aggregateCamera;
  const offset = args.viewSlot * STAR_CAMERA_STRIDE_BYTES;
  writeUniformBuffer(
    device,
    camera,
    STAR_UNIFORMS,
    {
      cam: { viewProj: args.vp, viewportPx: args.viewportPx, pxPerRad: args.pxPerRad },
      sizePx: args.sizePx,
      brightness: args.brightness,
      glowOverlap: args.glowOverlap,
      pickPass: 0, // the visual path
      aggregateIntensityCap: args.aggregateIntensityCap,
      pxPerRad: args.pxPerRad,
      ...starFocusUniforms(args.focus),
      pickCode: 0,
    },
    offset,
  );

  const knee = args.stream === 'leaf' || args.capture;
  const { extinction } = args;
  pass.setPipeline(
    extinction === null
      ? knee
        ? pipelines.kneedPlain
        : pipelines.linearPlain
      : knee
        ? pipelines.kneedExtincted
        : pipelines.linearExtincted,
  );
  pass.setBindGroup(
    0,
    bindGroup(device, STAR_CAMERA_LAYOUT, {
      uniforms: sizedBufferBinding(camera, STAR_UNIFORMS.size, offset),
    }),
  );
  pass.setBindGroup(1, starCutDrawGroup(star, gpu, cut, args.stream));
  pass.setBindGroup(2, starRecordsGroup(device, gpu));
  if (extinction !== null) {
    writeExtinctionKRgb(device, resources.extinctionKRgb, extinction.kRgb);
    pass.setBindGroup(
      3,
      bindGroup(device, STAR_EXTINCTION_LAYOUT, {
        extinctionRow: extinction.row,
        extinctionKRgb: resources.extinctionKRgb,
      }),
    );
  }
  pass.drawIndirect(cut.draws, args.stream === 'leaf' ? 0 : AGG_DRAW_BYTE_OFFSET);
};
