import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { MilkyWayRuntime } from '../../@types/MilkyWayRuntime';
import { selectMilkyWayParts } from '../../state/milkyWay/selectors';

/**
 * The renderers the field's compute and composite both declare, so the composite never adds a
 * target the compute has yet to write. Null while the field part is off: nothing compiles then.
 */
export function fieldRenderersFor(runtime: MilkyWayRuntime, state: PassState) {
  return selectMilkyWayParts(state.settings.milkyWay).field
    ? { field: runtime.field.field, ism: runtime.field.ism }
    : { field: null, ism: null };
}
