import type { ClaimTimestampWrites } from '../../../../../@types/gpu/timing/ClaimTimestampWrites';
import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { AsteroidKeplerDef } from '../../@types/AsteroidKeplerDef';
import type { AsteroidKeplerFrame } from '../../@types/AsteroidKeplerFrame';
import type { AsteroidKeplerRows } from '../../@types/AsteroidKeplerRows';
import { ASTEROID_INSTANCE_COUNT_BYTE } from '../../data/asteroidDrawArgs.constants';
import { dispatchAsteroidKepler } from '../dispatch/dispatchAsteroidKepler';

/** Clears the draw count, then solves and culls `rows` in one compute pass. */
export const encodeAsteroidKepler: EncodeFn<
  AsteroidKeplerDef,
  [rows: AsteroidKeplerRows, frame: AsteroidKeplerFrame, claimTimestampWrites: ClaimTimestampWrites]
> = (encoder, solver, rows, frame, claimTimestampWrites) => {
  // In the encoder, ordered with the passes: a queue write would land before the whole submit.
  encoder.clearBuffer(rows.draws, ASTEROID_INSTANCE_COUNT_BYTE, 4);
  const pass = encoder.beginComputePass({
    label: 'asteroid-kepler',
    ...claimTimestampWrites(),
  });
  dispatchAsteroidKepler(pass, solver, rows, frame);
  pass.end();
};
