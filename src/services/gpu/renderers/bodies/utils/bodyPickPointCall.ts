import type { Materialized } from '../../../../../@types/rendering/resources/Materialized';
import type { Ready } from '../../../../../@types/rendering/Ready';
import type { BodyPickDef } from '../@types/BodyPickDef';
import type { BodyPickPointCallRecord } from '../@types/BodyPickPointCallRecord';
import { resourcesFor } from '../../../resources/resourcesFor';

/** The GPU bytes of point-pick call `slot`, made the first time a submit reaches that many calls. */
export function bodyPickPointCall(
  pick: Ready<BodyPickDef>,
  slot: number,
): Materialized<BodyPickPointCallRecord> {
  return resourcesFor(pick.device, pick.resources.pointCalls, String(slot));
}
