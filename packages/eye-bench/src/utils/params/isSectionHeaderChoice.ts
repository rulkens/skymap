import type { ChoiceParam } from '../../../@types/params/ChoiceParam';
import type { EyeParam } from '../../../@types/params/EyeParam';

/** A choice the panel draws in its section's header instead of as a row. */
export function isSectionHeaderChoice(param: EyeParam): param is ChoiceParam {
  return param.kind === 'choice' && param.inSectionHeader === true;
}
