import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import type { SampledTrack } from '../../../@types/scene/SampledTrack';
import { positionDriverById } from '../../../data/bodies/positionDrivers';
import { SAMPLED_BODIES } from '../../../data/bodies/sampledBodies';
import { findByIdOrThrow } from '../../object/findByIdOrThrow';
import { orbitRowPlacement } from '../../orbit/orbitRowPlacement';
import { sampledCraftPositionMpc } from '../../orbit/sampledCraftPositionMpc';

/**
 * bodyPositionMpcAtFrom — `bodyPositionMpcAt` with the track lookup passed in, so a worker task can
 * place bodies from tracks it was handed, with no registry module state behind it. One body's
 * world position at `simDays`, placed by the same rows `deriveBodyStates` walks, for this body
 * only: the whole-scene derive is a one-deep cache that sampling hundreds of instants would
 * thrash. A craft with no track in `lookup` sits at Earth's centre, absent.
 */
export function bodyPositionMpcAtFrom(
  lookup: (id: string) => SampledTrack | undefined,
  id: string,
  simDays: number,
): Vec3 {
  const driver = positionDriverById(id);
  switch (driver.kind) {
    case 'anchor':
      return driver.positionMpc;
    case 'orbit':
      return orbitRowPlacement(
        driver,
        bodyPositionMpcAtFrom(lookup, driver.elements.focusId, simDays),
        simDays,
      ).positionMpc;
    case 'sampled': {
      const track = lookup(id);
      if (track === undefined) return bodyPositionMpcAtFrom(lookup, 'earth', simDays);
      const body = findByIdOrThrow(SAMPLED_BODIES, id, 'bodyPositionMpcAtFrom');
      return sampledCraftPositionMpc(body, track, simDays, (other, days) =>
        bodyPositionMpcAtFrom(lookup, other, days),
      );
    }
    case 'surfaceFixed':
      throw new Error(`bodyPositionMpcAtFrom: '${id}' is a surface site`);
  }
}
