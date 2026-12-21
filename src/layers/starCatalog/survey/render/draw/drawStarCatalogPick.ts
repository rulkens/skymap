import type { Ready } from '../../../../../@types/rendering/Ready';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import STAR_VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { StarCatalogId } from '../../../@types/StarCatalogId';
import type { StarCatalogDef } from '../../@types/StarCatalogDef';
import type { StarSurveyLedger } from '../../@types/StarSurveyLedger';
import type { StarCatalogPickDef } from '../../@types/StarCatalogPickDef';
import type { StarCatalogPickDrawArgs } from '../../@types/StarCatalogPickDrawArgs';
import { starCutDrawGroup } from '../../../octreeCut/utils/starCutDrawGroup';
import { starFocusUniforms } from '../../utils/starFocusUniforms';
import { starRecordsGroup } from '../../utils/gpu/starRecordsGroup';
import { STAR_CAMERA_LAYOUT } from '../layouts/starCameraLayout';

const STAR_UNIFORMS = STAR_VERTEX.structs.StarUniforms.uniform;

/**
 * One source's leaf list into the pick pass: stamps `(pickCode << 26) | recordIdx`. A leaf is
 * listed only while on screen with fade above zero, so what clicks is what drew. The records and
 * lists are the visual renderer's; the pick owns only its uniforms, since writing the visual
 * camera buffer would race at submit.
 */
export const drawStarCatalogPick: DrawFn<
  StarCatalogPickDef,
  [
    survey: Ready<StarCatalogDef>,
    surveys: StarSurveyLedger,
    source: StarCatalogId,
    args: StarCatalogPickDrawArgs,
  ]
> = (pass, { device, pipelines, resources }, survey, surveys, source, args) => {
  const gpu = survey.resources.sources.cache.get(source);
  if (gpu === undefined || surveys.get(source)?.live.lastMs == null) return;

  // Source-independent, so the repeated write per source is idempotent.
  writeUniformBuffer(device, resources.uniforms, STAR_UNIFORMS, {
    cam: { viewProj: args.vp, viewportPx: args.viewportPx, pxPerRad: args.pxPerRad },
    sizePx: args.sizePx,
    brightness: 1, // the pick fragment ignores intensity; 1.0 keeps the shared vertex math finite
    glowOverlap: 1,
    pickPass: 1,
    aggregateIntensityCap: 0,
    pxPerRad: 0,
    ...starFocusUniforms(args.focus),
    pickCode: args.pickCode,
  });

  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, bindGroup(device, STAR_CAMERA_LAYOUT, { uniforms: resources.uniforms }));
  pass.setBindGroup(1, starCutDrawGroup(survey, gpu, gpu, 'leaf'));
  pass.setBindGroup(2, starRecordsGroup(device, gpu));
  pass.setBindGroup(3, args.extinction);
  pass.drawIndirect(gpu.draws, 0);
};
