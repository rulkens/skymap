import type { GalaxyAnnotation } from '../../../@types/galaxyStructure/GalaxyAnnotation';

/** The write that did not land, kept so it can be sent again. */
export type TraceSaveFailure = {
  readonly id: string;
  readonly annotation: GalaxyAnnotation | null;
  readonly message: string;
  /** The file on disk is not the one the work was made from. */
  readonly conflict: boolean;
};
