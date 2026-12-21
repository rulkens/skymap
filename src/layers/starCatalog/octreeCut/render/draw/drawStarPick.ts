import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SlabView } from '../../../../../@types/engine/frame/SlabView';
import type { FocusUniformsValue } from '../../../../../@types/rendering/FocusUniformsValue';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { rebaseViewProj } from '../../../../../utils/camera/projection/rebaseViewProj';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import type { StarCatalogPickDef } from '../../../survey/@types/StarCatalogPickDef';
import { drawStarCatalogPick } from '../../../survey/render/draw/drawStarCatalogPick';
import type { StarSurveyLedger } from '../../../survey/@types/StarSurveyLedger';
import type { StarCutInputs } from '../../@types/StarCutInputs';
import { starFocusRelCam } from '../starFocusRelCam';

/**
 * Stamp every drawn LEAF star's packed identity into the NEAR0 r32uint pick pass, from the lists
 * the last frame's GPU cut left, so a hover/click names exactly a star that frame drew. Rebased
 * about the CUT's origin, as `drawStarCut` does: the pick must land node for node on the visual draw.
 */
export const drawStarPick: DrawFn<
  StarCatalogPickDef,
  [
    survey: Ready<StarCatalogDef>,
    surveys: StarSurveyLedger,
    view: SlabView,
    inputs: StarCutInputs,
    pxPerRad: number,
    focus: FocusUniformsValue,
    pickCode: number,
    extinction: GPUBindGroup,
  ]
> = (pass, pick, survey, surveys, view, inputs, pxPerRad, focus, pickCode, extinction) => {
  const vp = narrowMat4(rebaseViewProj(view.slab.vp, inputs.cut.originMpc));
  const focusSphere = starFocusRelCam(focus, inputs.cut.originMpc);
  for (const { source } of inputs.cut.sources) {
    drawStarCatalogPick(pass, pick, survey, surveys, source, {
      vp,
      viewportPx: view.viewportPx,
      pxPerRad,
      sizePx: inputs.sizePx,
      focus: focusSphere,
      pickCode,
      extinction,
    });
  }
};
