import { PARAM_SECTIONS } from '../../params/data/paramSections.constant';
import { groupsOf } from '../params/groupsOf';
import { foldKeyOf } from './foldKeyOf';

/** Every section open unless its row says folded, and in each section only its first group. */
export function defaultFoldsOpen(): Record<string, boolean> {
  return Object.fromEntries(
    PARAM_SECTIONS.flatMap(({ name, folded }) => [
      [foldKeyOf(name), !folded],
      ...groupsOf(name).map((group, i) => [foldKeyOf(name, group), i === 0]),
    ]),
  );
}
