import type { ParamGroup } from '../../../@types/params/ParamGroup';
import type { ParamSection } from '../../../@types/params/ParamSection';

/** A section's fold key is its name; a group's is prefixed with its section's, so the two can share a name. */
export function foldKeyOf(section: ParamSection, group?: ParamGroup): string {
  return group === undefined ? section : `${section}/${group}`;
}
