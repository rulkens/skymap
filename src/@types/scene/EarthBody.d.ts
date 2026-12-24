/**
 * EarthBody — a seeded scene body standing in for planet Earth.
 *
 * The record carries authored constants only — identity, not runtime-derived
 * state: an `id`/`label` for identity and UI and the body's physical `surface`.
 * Earth's time-varying position and orientation live in its `BodyState`, derived
 * from the orbital elements by `deriveBodyStates`, never baked here. The Blue
 * Marble skin is no longer a per-body `textureUrl`: Earth now rides the keyed
 * `bodyTextures` slot family alongside the other textured bodies, so the texture
 * is demanded by proximity through the registry, not authored here.
 *
 * `surface.datumRadiusM` is authored in SI metres and resolved into a draw-space
 * sphere by `composeBodyMvp` at render time rather than being pre-scaled into
 * Mpc here, keeping the unit conversion in one place.
 */

import type { BodySurface } from './BodySurface';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { SceneBodyId } from './SceneBodyId';

export type EarthBody = {
  readonly id: SceneBodyId;
  readonly label: string;
  readonly surface: BodySurface;
  /** Apparent diameter (px) at or above which the body draws resolved; below it, a point or glint. */
  readonly resolvePx: number;
  /** The hue of Earth's dot when too small to see; not `albedo`, which would read as a flat-lit body. */
  readonly glintTint: Vec3;
  readonly geometricAlbedo: number;
};
