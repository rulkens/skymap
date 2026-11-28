import type { ActionParam } from '../../../@types/params/ActionParam';
import type { EyeParam } from '../../../@types/params/EyeParam';

/** A group's reset row, which the panel draws in the group's header instead of as a row. */
export function isGroupReset(param: EyeParam): param is ActionParam {
  return param.kind === 'action' && param.action === 'resetGroup';
}
