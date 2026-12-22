import type { GalaxyFieldMixtureInput } from '../mixture/@types/GalaxyFieldMixtureInput';
import type { GalaxyFieldModel } from './GalaxyFieldModel';

/**
 * The committed field model with what it was built from: `input` is the one the stages must key
 * on, so a stage never pairs a fresh input with a model still in flight. `seq` is the worker reply
 * this model equals, the `base` of the next request.
 */
export type FieldModelAsset = {
  readonly input: GalaxyFieldMixtureInput;
  readonly model: GalaxyFieldModel;
  readonly seq: number;
};
