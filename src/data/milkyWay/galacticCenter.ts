/**
 * galacticCenter — coordinates of the Milky Way's dynamical center.
 *
 * The catalog data origin sits at the OBSERVER (Earth/Sun), so the
 * Milky Way's center is NOT at world (0, 0, 0).  It's offset by
 * ~8 kpc in the direction of Sagittarius A\*, the supermassive black
 * hole at the galactic center.  The Milky Way point cloud places its
 * model matrix at `MILKY_WAY_CENTER_WORLD` (`milkyWayModelMatrix.ts`)
 * so the cloud renders where the galaxy actually is in space.
 *
 * ## Why a separate file (not in `namedGalaxies` or `famous_galaxies.seed.json`)
 *
 * The famous-galaxies pipeline (`tools/buildFamous.ts`,
 * `famous_galaxies.seed.json`) is for extragalactic objects with a
 * meaningful "distance from us".  The Milky Way's own center is a
 * different kind of thing: we're INSIDE the galaxy, the conventional
 * catalog distance to it is undefined (we'd need to pick a reference
 * point — bulge, Sgr A\*, mean stellar position).  Adding it to the
 * famous seed would also enroll it as a regular point in `famous.bin`
 * and double-render it next to the point cloud.
 *
 * Per-galaxy disk impostors (e.g. M31) read THEIR center from the
 * famous bin's positions array via the existing meta lookup; only the
 * Milky Way needs this special case.
 */

import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { GALACTIC_CENTRE_ANCHOR } from '../places/galacticCentre';

/**
 * World-space position of the Milky Way's center: the SAME place seed the
 * black hole and every S-star orbit hang off (`data/places/galacticCentre`),
 * not a second transcription of the sky coordinates.
 *
 * This file once carried its own rounded pair — 266.4168 / −29.0078 at a
 * round-numbers 8.0 kpc — on the argument that placing a spiral impostor is a
 * 2%-tolerant use. It is, in isolation; but the impostor and the black hole are
 * BOTH on screen at the Galactic Centre, and 2% of R₀ is 178 pc of visible
 * offset between the disc's hub and the object it is the hub of. Two spellings
 * of one position is the whole bug: there is no tolerance at which they line up.
 */
export const MILKY_WAY_CENTER_WORLD: Vec3 = GALACTIC_CENTRE_ANCHOR.positionMpc as Vec3;

/** The Sun's galactocentric radius R₀ (kpc): the anchor's own distance, the world origin being the observer. */
export const SUN_GALACTOCENTRIC_RADIUS_KPC = Math.hypot(...MILKY_WAY_CENTER_WORLD) * 1000;

/**
 * Physical radius (kpc) of the Milky Way's stellar disc — THE single home
 * of the number.  The rendered point cloud and the pick target size from
 * it via `MILKY_WAY_RADIUS_MPC` (`milkyWayRadiusMpc.ts`, a pure unit
 * conversion of this constant), and the selection ring borrows it the way
 * the galaxy branch borrows a catalog `diameterKpc` — so the disc the
 * user sees, the area that takes the click, and the ring drawn around it
 * all agree on ONE physical radius.
 *
 * 17.5 kpc = a ~35 kpc stellar disk, chosen so the Sun's R₀ = 8.178 kpc
 * offset sits mid-disk at ~47% of the radius — in the arm region where
 * it belongs, not on the bulge's edge.
 */
export const MILKY_WAY_DISC_RADIUS_KPC = 17.5;
