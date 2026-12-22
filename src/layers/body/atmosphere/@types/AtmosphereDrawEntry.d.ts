/**
 * AtmosphereDrawEntry — one atmosphere body resolved from one view by
 * `atmosphereEntry` (see its header): the seeded body, its
 * `AtmosphereParams` row, and the pose-dependent values the sky-view bake and
 * the shell draw share. An entry exists only where `ctx.bodyPose` resolved, so
 * consumers read these fields unguarded.
 */

import type { EarthBody } from '../../../../@types/scene/EarthBody';
import type { PlanetBody } from '../../../../@types/scene/PlanetBody';
import type { AtmosphereParams } from '../../../../@types/atmosphere/AtmosphereParams';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

export type AtmosphereDrawEntry = {
  readonly body: EarthBody | PlanetBody;
  readonly params: AtmosphereParams;
  /** Atmosphere-top radius in METRES (params.atmosphereTopKm × KM_TO_M). */
  readonly atmosphereTopM: number;
  /** Camera in body-local ATMOSPHERE-TOP-RADIUS units (bodySlabCamLocal). */
  readonly camLocal: Vec3;
  /** Sun direction in the body's local frame (sunDirLocal, unit). */
  readonly sunLocal: Vec3;
  /** Eye inside the shell's handoff band (`hostBandOpen` over `atmosphereInsideBand`). */
  readonly inside: boolean;
};
