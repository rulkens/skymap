import type { Ready } from '../../../../../@types/rendering/Ready';
import type { IsmMapDef } from '../../ismMap/@types/IsmMapDef';
import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';
import type { FieldVolumesDef } from '../../volumes/@types/FieldVolumesDef';
import type { PlacementDef } from '../../placement/@types/PlacementDef';
import type { AssetSlot } from '../../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { IsmMapFluidRequest } from '../../ismMap/render/@types/IsmMapFluidRequest';
import type { GalaxyFieldModel } from '../../@types/GalaxyFieldModel';
import type { GalaxyFieldRenderer } from '../../@types/GalaxyFieldRenderer';

/**
 * What a stage row, a dispatch-input builder or the probe reads. The volumes, ISM and
 * placement renderers arrive ready: the runner does not call a row until all three are compiled.
 */
export type FieldStageContext = {
  readonly device: GPUDevice;
  readonly input: GalaxyFieldMixtureInput;
  readonly model: GalaxyFieldModel;
  readonly field: GalaxyFieldRenderer;
  readonly volumes: Ready<FieldVolumesDef>;
  readonly ism: Ready<IsmMapDef>;
  readonly placement: Ready<PlacementDef>;
  /** The fluid rebuild, which outlives the frame the row ran in. */
  readonly ismMap: AssetSlot<null, IsmMapFluidRequest>;
};
