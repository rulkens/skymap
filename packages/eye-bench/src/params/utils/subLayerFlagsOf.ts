import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import { EYE_SUB_LAYERS } from '../../../../../src/layers/eye/globe/data/eyeSubLayers.constant';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** The renderer's draw flags from the Model toggles, whose ids are the sub-layers' own. */
export function subLayerFlagsOf(values: ParamValues): EyeDrawFlags {
  return {
    subLayers: Object.fromEntries(
      EYE_SUB_LAYERS.map((row) => [row.id, values[row.id] === true]),
    ) as EyeDrawFlags['subLayers'],
  };
}
