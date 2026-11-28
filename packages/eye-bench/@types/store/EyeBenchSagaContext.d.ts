import type { EyeBenchResources } from '../render/EyeBenchResources';

/** What a saga reaches for with `getContext`. */
export type EyeBenchSagaContext = {
  resources: EyeBenchResources;
};
