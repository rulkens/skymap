import type { ResourceSpec } from './ResourceSpec';

/** A renderer's resources by the name its functions read them under. */
export type ResourceSpecRecord = Readonly<Record<string, ResourceSpec>>;
