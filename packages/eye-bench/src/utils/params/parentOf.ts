import type { EyeParam } from '../../../@types/params/EyeParam';

/** The row `param` nests under in the panel (a part tree toggle's `parent`); undefined for the rest. */
export function parentOf(param: EyeParam): string | undefined {
  return param.kind === 'toggle' ? param.parent : undefined;
}
