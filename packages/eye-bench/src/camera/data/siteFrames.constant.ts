import type { SurfaceSiteId } from '../../../../../src/@types/scene/SurfaceSiteId';
import { EYE_FOVEA_PIT } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import { RETINA_SEMI_AXIS_Z_MM } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';
import { dot3 } from '../../../../../src/utils/math/dot3';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { EYE_BODY_ID } from './eyeBodyId.constant';
import { GANGLION_PIVOT_CELL_UM } from './ganglionPivotCellUm.constant';
import { MM_PER_M } from './mmPerM.constant';

/** The foveal rim stands about 0.1 mm proud of the pit: the bowl keeps this much inside the wall. */
const RETINA_CLEARANCE_MM = 0.15;

const p = GANGLION_PIVOT_CELL_UM;
/** The pivot's step from the nucleus centre, eye m: the cell map's rotation and scale alone. */
const PIVOT_FROM_NUCLEUS_M = EYE_FROM_CELL.map(
  (row) => (row[0] * p[0] + row[1] * p[1] + row[2] * p[2]) / MM_PER_M,
) as Vec3;

/** The pivot, in the ganglion cell's nucleus 0.5 mm temporal of the pit, ~64 µm under the retina's surface. */
const GANGLION_PIVOT_ROOT_M = [0, 1, 2].map(
  (i) => (EYE_FROM_CELL[i]![3] - EYE_CENTRE_MM[i]!) / MM_PER_M + PIVOT_FROM_NUCLEUS_M[i]!,
) as Vec3;

/** The bowl's ground over the nucleus centre (see below); the pivot stands its rise nearer. */
const BOWL_GROUND_OVER_NUCLEUS_M = 0.135e-3;

/**
 * SITE_FRAMES — the places the site arm can orbit; everything site-specific is in its row. Both
 * pivot in the ganglion cell's nucleus (owner, 2026-11-29: the view centres on the cell), a
 * fifth of the way in from its top, where no mitochondrion crosses the way in (GANGLION_PIVOT_CELL_UM), up the
 * pit's inward normal (+z, north +y), so the way in runs parallel to the optical axis 0.5 mm off it
 * and the two turntables share one frame: a hand-over between them keeps heading and elevation.
 * The fovea: its 0.3 mm extent arrives 2.8 mm up, the pit 0.5 mm off the centre of the view, and
 * puts the engage band at 12 mm, inside the 13 mm release that leaves the camera on the way in 2 mm
 * behind the lens. The nucleus centre lies 0.135 mm under the bowl's ground: the least depth at which the
 * bowl (the retina ellipsoid's inscribed sphere, its polar semi-axis less the clearance), centred
 * 0.5 mm aside, stays inside the smooth wall (within 2 µm of it 2.3 mm temporal of the pit). 3 mm
 * of pan spans the macula. The opening is the pupil at rest: its plane (z -4.4) 18.69 mm up the
 * way in, 2 mm in radius.
 * The ganglion cell (the Cells layer's): a free orbit, from below the retina too. A 20 µm extent
 * arrives 0.19 mm off, the soma and its dendrites; the 30 µm standoff fills the view with the soma
 * and rates the funnel, and the wheel goes on into the nucleus to 20 nm, where the view's 11 nm
 * height holds one nucleosome, the cell scene's closest look; 0.4 mm of pan reaches the cone's
 * body. Its 1.6 mm release funnels the camera up over the cell
 * (from wherever it is) to where the fovea takes it. It sits in the retina, so it has no opening:
 * the way in is the fovea's (`via`).
 */
export const SITE_FRAMES: readonly SiteFrame[] = [
  {
    id: 'fovea' as SurfaceSiteId,
    rootHostId: EYE_BODY_ID,
    pointRootM: GANGLION_PIVOT_ROOT_M,
    upRoot: EYE_FOVEA_PIT.inward,
    extentM: 0.3e-3,
    standoffRadii: 1.5,
    releaseRangeM: 13e-3,
    opening: { rangeM: 18.69e-3, radiusM: 2e-3 },
    bowlRadiusM: (RETINA_SEMI_AXIS_Z_MM - RETINA_CLEARANCE_MM) / MM_PER_M,
    depthM: BOWL_GROUND_OVER_NUCLEUS_M - dot3(PIVOT_FROM_NUCLEUS_M, EYE_FOVEA_PIT.inward),
    panRadiusM: 3e-3,
  },
  {
    id: 'ganglion' as SurfaceSiteId,
    rootHostId: EYE_BODY_ID,
    pointRootM: GANGLION_PIVOT_ROOT_M,
    upRoot: EYE_FOVEA_PIT.inward,
    extentM: 20e-6,
    standoffRadii: 1.5,
    closestRangeM: 20e-9,
    releaseRangeM: 1.6e-3,
    freeOrbit: true,
    panRadiusM: 0.4e-3,
    via: 'fovea' as SurfaceSiteId,
    part: 'cells',
  },
];
