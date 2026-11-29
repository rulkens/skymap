import type { ParamSection } from '../../../@types/params/ParamSection';

/** A section's fold key is its name; a group's (a `ParamGroup`, or a part tree row with rows
 * under it, by id) is prefixed with its section's, so the two can share a name. */
export function foldKeyOf(section: ParamSection, group?: string): string {
  return group === undefined ? section : `${section}/${group}`;
}
