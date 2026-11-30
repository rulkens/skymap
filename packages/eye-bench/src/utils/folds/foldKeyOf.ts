import type { ParamSection } from '../../../@types/params/ParamSection';

/** A section's fold key is its name; a group's is prefixed with its section's, so the two can
 * share a name (the Eye section and the Model section's Eye step). */
export function foldKeyOf(section: ParamSection, group?: string): string {
  return group === undefined ? section : `${section}/${group}`;
}
