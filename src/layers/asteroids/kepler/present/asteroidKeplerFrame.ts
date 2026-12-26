import type { AsteroidClass } from '../../../../@types/asteroids/AsteroidClass';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { AsteroidsRuntime } from '../../@types/AsteroidsRuntime';
import type { AsteroidKeplerFrame } from '../@types/AsteroidKeplerFrame';
import { ASTEROID_FORMAT } from '../../../../data/asteroids/asteroidFormat';
import { SCALE_UNITS } from '../../../../data/scaleUnits';
import { SELECTION_NONE_SENTINEL } from '../../../../data/selectionEncoding';
import { selectedAsteroidRows } from '../../selection/utils/selectedAsteroidRows';
import { asteroidClassRecord } from '../utils/asteroidClassRecord';
import { asteroidHLimitCenti } from '../utils/asteroidHLimitCenti';
import { asteroidKeptFraction } from '../utils/asteroidKeptFraction';
import { asteroidSunFromCamAu } from '../utils/asteroidSunFromCamAu';
import { asteroidsDrawn } from '../utils/asteroidsDrawn';

/**
 * The frame's solve values, or `null` when no dot can show (the same gate as the dot pass). The
 * cull uses the frame's eye; a stereo or dome view's own eye only moves where a kept dot lands. The
 * thinning keys on `cam.distance`, the eye-to-target range: how far out the view frames, wherever
 * the eye sits.
 */
export function asteroidKeplerFrame(
  runtime: AsteroidsRuntime,
  ctx: FrameView,
  state: PassState,
  fade: Readonly<Record<AsteroidClass, number>>,
): AsteroidKeplerFrame | null {
  const { simDays } = ctx.snapshot;
  if (!asteroidsDrawn(fade, simDays)) return null;
  const catalog = runtime.slot.current()?.catalog;
  const selectedRow = catalog ? selectedAsteroidRows(state.selection, catalog)[0] : undefined;
  const tuning = state.settings.asteroidTuning;
  const zoomAu = ctx.cam.distance / SCALE_UNITS.AU_TO_MPC;
  const byClass = catalog?.hCentiByClass;
  const kept = byClass ? asteroidKeptFraction(byClass, fade, zoomAu, tuning) : 1;
  const lift = tuning.lift * state.settings.asteroids.brightness;
  return {
    simJd: simDays,
    sunFromCamAu: asteroidSunFromCamAu(ctx.drawCamPos),
    exposure: asteroidClassRecord((cls) => lift * tuning.perClass[cls].brightness),
    classFade: fade,
    hLimitCenti: asteroidClassRecord((cls) =>
      byClass ? asteroidHLimitCenti(byClass[cls], kept) : ASTEROID_FORMAT.hNone,
    ),
    selectedRow: selectedRow ?? SELECTION_NONE_SENTINEL,
    minFlux: asteroidClassRecord((cls) => 10 ** (-0.4 * tuning.perClass[cls].limitingMag)),
    maxPhaseDimMag: tuning.maxPhaseDimMag,
  };
}
