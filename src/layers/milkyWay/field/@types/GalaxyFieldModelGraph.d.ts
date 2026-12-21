import type { GalaxyFieldMixtureInput } from '../mixture/@types/GalaxyFieldMixtureInput';
import type { GalaxyFieldModel } from './GalaxyFieldModel';

/**
 * A memoised model builder: each call recomputes only the nodes whose inputs moved, and hands back
 * the previous output object for every node that did not.
 */
export type GalaxyFieldModelGraph = (input: GalaxyFieldMixtureInput) => GalaxyFieldModel;
