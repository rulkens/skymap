import type { DiscGeometry } from './DiscGeometry';
import type { GalaxyAnnotation } from '../../../@types/galaxyStructure/GalaxyAnnotation';

/** The part of an annotation the owner edits; what undo and redo step over. */
export type TraceDoc = Pick<GalaxyAnnotation, 'alignment' | 'arms' | 'centre' | 'done'> & {
  /** A disc drawn here, in the loaded photo's pixels; null where the recipe's serves. */
  readonly drawnDisc: DiscGeometry | null;
};
