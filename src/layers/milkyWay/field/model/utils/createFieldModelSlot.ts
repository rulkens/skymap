import type { AssetSlot } from '../../../../../../packages/shared/src/@types/loading/AssetSlot';
import { createAssetSlot } from '../../../../../../packages/shared/src/services/loading/AssetSlot';
import type { FieldModelAsset } from '../../@types/FieldModelAsset';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';
import { fetchFieldModel } from './fetchFieldModel';

/**
 * The field model's asset slot: request = the mixture input, value = the model built from it. A
 * reload (a dust toggle, a knob) fetches against the committed model, which keeps serving until
 * the new one lands; the landing asks for a frame so the planner picks it up. A null request
 * (v1 is selected) commits null at once without touching the worker, so the gate it holds opens.
 */
export function createFieldModelSlot(
  requestRender: () => void,
): AssetSlot<FieldModelAsset | null, GalaxyFieldMixtureInput | null> {
  const slot: AssetSlot<FieldModelAsset | null, GalaxyFieldMixtureInput | null> = createAssetSlot({
    name: 'milkyWay:fieldModel',
    fetch: async (input) => (input === null ? null : fetchFieldModel(input, slot.current())),
    commit: async () => requestRender(),
  });
  return slot;
}
