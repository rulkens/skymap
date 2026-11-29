import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import { MODEL_PARTS } from '../../model/data/modelParts.constant';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';
import type { ParamValues } from '../../../@types/params/ParamValues';

/** The renderer's draw flags from the part tree rows that switch its sub-layers. */
export function subLayerFlagsOf(values: ParamValues): EyeDrawFlags {
  return {
    subLayers: Object.fromEntries(
      MODEL_PARTS.flatMap((part) =>
        'subLayer' in part ? [[part.subLayer, isModelPartDrawn(values, part.id)]] : [],
      ),
    ) as EyeDrawFlags['subLayers'],
  };
}
