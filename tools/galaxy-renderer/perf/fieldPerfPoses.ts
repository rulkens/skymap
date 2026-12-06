import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';
import { orbitEye } from '../src/engine/camera/orbitEye';
import { MILKY_WAY_DISC_RADIUS_KPC } from '../../../src/data/milkyWay/galacticCenter';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../src/data/milkyWay/milkyWayGalaxyParams';
import { outerRadiusOf } from '../../../src/services/engine/galaxyGenerator/shared/outerRadiusOf';

/** The Sun's galactocentric radius (kpc), as quoted in `galacticCenter.ts` (R0 = 8.178). */
const SUN_RADIUS_KPC = 8.178;
const SUN_AZ = 0.5;
// Not exactly 0: the disc plane is a degenerate view axis for the dust slices.
const SUN_EL = 0.03;
const OUTWARD_LOOK_DIST = 4;

/** Model units are the generator's; the disc spans `outerRadiusOf` of them. */
const sunRadius =
  (SUN_RADIUS_KPC / MILKY_WAY_DISC_RADIUS_KPC) * outerRadiusOf(MILKY_WAY_GALAXY_PARAMS);

// Looking outward: put the target beyond the eye on the centre-to-eye ray, then orbit back to it.
const anticentreTarget = orbitEye(SUN_AZ, SUN_EL, sunRadius + OUTWARD_LOOK_DIST, [0, 0, 0]);

export const FIELD_PERF_POSES: readonly FieldPerfPose[] = [
  { name: 'overview', pose: { az: 0.5, el: 1.05, dist: 31 } },
  { name: 'edge-on', pose: { az: 0.5, el: 0.06, dist: 30 } },
  { name: 'close', pose: { az: 0.5, el: 0.5, dist: 14 } },
  { name: 'in-disc', pose: { az: 0.5, el: 0.03, dist: 8 } },
  { name: 'core', pose: { az: 0.5, el: 0.3, dist: 2 } },
  { name: 'sun-centre', pose: { az: SUN_AZ, el: SUN_EL, dist: sunRadius, target: [0, 0, 0] } },
  {
    name: 'sun-anticentre',
    pose: { az: SUN_AZ + Math.PI, el: -SUN_EL, dist: OUTWARD_LOOK_DIST, target: anticentreTarget },
  },
];
