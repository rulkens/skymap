import type { AssetSlot } from '../../../../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../../../../packages/shared/src/services/loading/AssetSlot';
import type { FieldModelAsset } from '../../@types/FieldModelAsset';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';
import { fetchFieldModel } from './fetchFieldModel';

/**
 * The field model's asset slot: request = the mixture input, value = the model built from it.
 * A reload (a dust toggle, a knob) fetches against the committed model, which keeps serving until
 * the new one lands; the landing asks for a frame so the planner picks it up.
 */
export function createFieldModelSlot(
  requestRender: () => void,
): AssetSlot<FieldModelAsset, GalaxyFieldMixtureInput> {
  const slot: AssetSlot<FieldModelAsset, GalaxyFieldMixtureInput> = createAssetSlot({
    name: 'milkyWay:fieldModel',
    fetch: (input) => fetchFieldModel(input, slot.current()),
    commit: async () => requestRender(),
  });
  return slot;
}
