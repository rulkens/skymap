import { PARAM_SECTIONS } from '../../params/data/paramSections.constant';
import { groupsOf } from '../params/groupsOf';
import { foldKeyOf } from './foldKeyOf';

/** Every section and group open. */
export function defaultFoldsOpen(): Record<string, boolean> {
  return Object.fromEntries(
    PARAM_SECTIONS.flatMap(({ name }) => [
      [foldKeyOf(name), true],
      ...groupsOf(name).map((group) => [foldKeyOf(name, group), true]),
    ]),
  );
}
