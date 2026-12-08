/**
 * galacticCenter — coordinates of the Milky Way's dynamical center.
 *
 * The catalog data origin sits at the OBSERVER (Earth/Sun), so the Milky
 * Way's center is NOT at world (0, 0, 0): it is offset by ~8 kpc toward
 * Sagittarius A\*. Not in `famous_galaxies.seed.json`: that would enroll it as
 * a regular point in `famous.bin` and double-render it next to the point cloud.
 */

import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { GALACTIC_CENTRE_ANCHOR } from '../places/galacticCentre';

/**
 * World-space position of the Milky Way's center: the SAME place seed the
 * black hole and every S-star orbit hang off (`data/places/galacticCentre`),
 * not a second transcription of the sky coordinates. Both are on screen at
 * the Galactic Centre, and a copy rounded by 2% of R₀ is 178 pc of visible
 * offset between the disc's hub and the object it is the hub of.
 */
export const MILKY_WAY_CENTER_WORLD: Vec3 = GALACTIC_CENTRE_ANCHOR.positionMpc as Vec3;

/** The Sun's galactocentric radius R₀ (kpc): the anchor's own distance, the world origin being the observer. */
export const SUN_GALACTOCENTRIC_RADIUS_KPC = Math.hypot(...MILKY_WAY_CENTER_WORLD) * 1000;

/**
 * Physical radius (kpc) of the Milky Way's stellar disc, the single home of
 * the number: the point cloud and the pick target size from it via
 * `MILKY_WAY_RADIUS_MPC`, and the selection ring borrows it. 17.5 puts the
 * Sun's R₀ = 8.178 kpc at ~47% of the radius, in the arm region, not on the
 * bulge's edge.
 */
export const MILKY_WAY_DISC_RADIUS_KPC = 17.5;
