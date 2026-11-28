import type { ParamGroup } from '../../../@types/params/ParamGroup';
import type { ParamSection } from '../../../@types/params/ParamSection';
import { EYE_PARAMS } from '../../params/data/eyeParams.constant';

/** A section's groups, in the order their first rows appear in the table. */
export function groupsOf(section: ParamSection): readonly ParamGroup[] {
  const rows = EYE_PARAMS.filter((param) => 'section' in param && param.section === section);
  return [
    ...new Set(rows.flatMap((param): ParamGroup[] => ('group' in param ? [param.group] : []))),
  ];
}
