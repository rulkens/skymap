import { effectAt } from './effectAt';
import { effectPaths } from './effectPaths';
import type { ClipData } from '../../../../../src/@types/animation/ClipData';
import type { SelectionRefBase } from '../../../../../src/@types/engine/selection/SelectionRefBase';

/** The selection ref of every Focus step in the draft that focuses something (not `ref: null`). */
export function focusRefs(draft: ClipData): SelectionRefBase[] {
  return effectPaths(draft).flatMap((path) => {
    const effect = effectAt(draft, path);
    return effect?.kind === 'focus' && effect.ref !== null ? [effect.ref] : [];
  });
}
