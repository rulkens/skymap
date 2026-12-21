/**
 * asteroidKeplerCompute — the PRELUDE solve and cull of every row, ahead of the dot pass that draws
 * the kept list on the POST_FOREGROUND line. Gate: the same `asteroidsDrawn` as the pass.
 */
import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { computeDef } from '../../../../services/engine/frame/computeDef';
import type { AsteroidsRuntime } from '../../@types/AsteroidsRuntime';
import { asteroidKeplerFrame } from '../present/asteroidKeplerFrame';
import { encodeAsteroidKepler } from '../render/encode/encodeAsteroidKepler';
import { asteroidKeplerRows } from '../utils/asteroidKeplerRows';

export function asteroidKeplerCompute(runtime: AsteroidsRuntime): ContentCompute<'asteroids'> {
  return computeDef({
    name: 'asteroid-kepler',
    scope: 'once',
    fade: 'asteroids',
    encodeRenderers: () => ({
      solver: asteroidKeplerRows(runtime) === null ? null : runtime.solver,
    }),
    encode(encoder, ctx, state, claimTimestampWrites, { solver }, fade) {
      const frame = asteroidKeplerFrame(runtime, ctx, state, fade);
      if (frame === null) return;
      encodeAsteroidKepler(
        encoder,
        solver,
        asteroidKeplerRows(runtime)!,
        frame,
        claimTimestampWrites,
      );
    },
  });
}
