/**
 * PlanetBody — a seeded scene body standing in for a planet.
 *
 * An authored data record in the same family as `EarthBody` (which is Earth's
 * specialised form, carrying a Blue Marble texture): an `id`/`label` for
 * identity and UI plus the constants that clothe the resolved sphere. The record
 * is identity only — a body's time-varying position and orientation live in its
 * `BodyState`, derived from the orbital elements by `deriveBodyStates`, never
 * baked here. A generic planet has no texture yet, so it is lit as a flat sphere
 * tinted by `albedo` (linear RGB, so it composites in the HDR pass); its
 * `surface` datum is authored in SI metres and converted to draw space at
 * render time, matching `EarthBody.surface`.
 */

import type { BodySurface } from './BodySurface';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { SceneBodyId } from './SceneBodyId';

export type PlanetBody = {
  readonly id: SceneBodyId;
  readonly label: string;
  readonly surface: BodySurface;
  readonly albedo: Vec3; // flat lit colour (no texture yet), linear RGB
  /** Measured geometric albedo for the body's brightness as a point; absent ⇒ the tint's luminance. */
  readonly geometricAlbedo?: number;
  /** Apparent diameter (px) at or above which the body draws resolved; below it, a point or glint. */
  readonly resolvePx: number;
  /** Which caption kind, and so which label checkbox, the row's name rides. */
  readonly captionKind: 'planet' | 'smallBody';
};
