import { MODEL_PARTS } from '../../model/data/modelParts.constant';
import { PARAM_SECTIONS } from '../../params/data/paramSections.constant';
import { groupsOf } from '../params/groupsOf';
import { foldKeyOf } from './foldKeyOf';

/** Every section open unless its row says folded, in each section only its first group, and each
 * part tree row's fold unless it says folded. */
export function defaultFoldsOpen(): Record<string, boolean> {
  return Object.fromEntries([
    ...PARAM_SECTIONS.flatMap(({ name, folded }) => [
      [foldKeyOf(name), !folded],
      ...groupsOf(name).map((group, i) => [foldKeyOf(name, group), i === 0]),
    ]),
    ...MODEL_PARTS.map((part) => [foldKeyOf('Model', part.id), !('folded' in part)]),
  ]);
}
