/**
 * asteroidKeplerCompute — the PRELUDE solve and cull of every row, ahead of the dot pass that draws
 * the kept list on the POST_FOREGROUND line. Gate: the same `asteroidsDrawn` as the pass. The cull
 * uses the frame's eye; a stereo or dome view's own eye only moves where a kept dot lands. The thinning
 * keys on `cam.distance`, the eye-to-target range: how far out the view frames, wherever the eye sits.
 */
import type { ContentCompute } from '../../../../@types/engine/frame/ContentCompute';
import { defineContentCompute } from '../../../../services/engine/frame/defineContentCompute';
import type { AsteroidsRuntime } from '../../@types/AsteroidsRuntime';
import { SELECTION_NONE_SENTINEL } from '../../../../data/selectionEncoding';
import { asteroidKeplerRows } from '../utils/asteroidKeplerRows';
import { ASTEROID_INSTANCE_COUNT_BYTE } from '../data/asteroidDrawArgs.constants';
import { dispatchAsteroidKepler } from '../render/dispatch/dispatchAsteroidKepler';
import { asteroidsDrawn } from '../utils/asteroidsDrawn';
import { asteroidSunFromCamAu } from '../utils/asteroidSunFromCamAu';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { ASTEROID_FORMAT } from '../../../../data/asteroids/asteroidFormat';
import { selectedAsteroidRows } from '../../selection/utils/selectedAsteroidRows';
import { asteroidKeptFraction } from '../utils/asteroidKeptFraction';
import { asteroidHLimitCenti } from '../utils/asteroidHLimitCenti';
import { asteroidClassRecord } from '../utils/asteroidClassRecord';

export function asteroidKeplerCompute(runtime: AsteroidsRuntime): ContentCompute<'asteroids'> {
  return defineContentCompute({
    name: 'asteroid-kepler',
    scope: 'once',
    fade: 'asteroids',
    encodeRenderers: () => ({
      solver: asteroidKeplerRows(runtime) === null ? null : runtime.solver,
    }),
    encode(encoder, ctx, state, claimTimestampWrites, { solver }, fade) {
      const { simDays } = ctx.snapshot;
      if (!asteroidsDrawn(fade, simDays)) return;
      const sunFromCamAu = asteroidSunFromCamAu(ctx.drawCamPos);
      const catalog = runtime.slot.current()?.catalog;
      const selectedRow = catalog ? selectedAsteroidRows(state.selection, catalog)[0] : undefined;
      const tuning = state.settings.asteroidTuning;
      const zoomAu = ctx.cam.distance / SCALE_UNITS.AU_TO_MPC;
      const byClass = catalog?.hCentiByClass;
      const kept = byClass ? asteroidKeptFraction(byClass, fade, zoomAu, tuning) : 1;
      const lift = tuning.lift * state.settings.asteroids.brightness;
      const rows = asteroidKeplerRows(runtime)!;
      // In the encoder, ordered with the passes: a queue write would land before the whole submit.
      encoder.clearBuffer(rows.draws, ASTEROID_INSTANCE_COUNT_BYTE, 4);
      const pass = encoder.beginComputePass({
        label: 'asteroid-kepler',
        ...claimTimestampWrites(),
      });
      dispatchAsteroidKepler(pass, solver, rows, {
        simJd: simDays,
        sunFromCamAu,
        exposure: asteroidClassRecord((cls) => lift * tuning.perClass[cls].brightness),
        classFade: fade,
        hLimitCenti: asteroidClassRecord((cls) =>
          byClass ? asteroidHLimitCenti(byClass[cls], kept) : ASTEROID_FORMAT.hNone,
        ),
        selectedRow: selectedRow ?? SELECTION_NONE_SENTINEL,
        minFlux: asteroidClassRecord((cls) => 10 ** (-0.4 * tuning.perClass[cls].limitingMag)),
        maxPhaseDimMag: tuning.maxPhaseDimMag,
      });
      pass.end();
    },
  });
}
