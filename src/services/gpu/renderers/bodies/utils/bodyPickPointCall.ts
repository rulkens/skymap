import type { Materialized } from '../../../../../@types/rendering/resources/Materialized';
import type { Ready } from '../../../../../@types/rendering/Ready';
import type { BodyPickDef } from '../@types/BodyPickDef';
import type { BodyPickPointCallRecord } from '../@types/BodyPickPointCallRecord';
import { resourcesFor } from '../../../resources/resourcesFor';

/** The GPU bytes of the point-pick draw named `callKey`, made the first time it is drawn. */
export function bodyPickPointCall(
  pick: Ready<BodyPickDef>,
  callKey: string,
): Materialized<BodyPickPointCallRecord> {
  return resourcesFor(pick.device, pick.resources.pointCalls, callKey);
}
