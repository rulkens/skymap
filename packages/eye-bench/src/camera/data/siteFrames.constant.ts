import type { SurfaceSiteId } from '../../../../../src/@types/scene/SurfaceSiteId';
import { EYE_FOVEA_PIT } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import { RETINA_SEMI_AXIS_Z_MM } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { normalize3 } from '../../../../shared/src/utils/math/normalize3';
import type { SiteFrame } from '../../../@types/camera/SiteFrame';
import { EYE_FROM_CELL } from '../../cell/data/eyeFromCell.constant';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { EYE_BODY_ID } from './eyeBodyId.constant';
import { MM_PER_M } from './mmPerM.constant';

/** The foveal rim stands about 0.1 mm proud of the pit: the bowl keeps this much inside the wall. */
const RETINA_CLEARANCE_MM = 0.15;

/**
 * SITE_FRAMES — the places the site arm can orbit; everything site-specific is in its row.
 * The fovea: the pit on the back wall, up its inward normal (+z, so north is +y). Its 0.3 mm
 * extent frames the pit on arrival (2.8 mm off) and puts the engage band at 12 mm, inside the
 * 13 mm release that leaves the camera on the axis 2 mm behind the lens (it ends at z -7.95). The
 * bowl is the retina ellipsoid's inscribed sphere (its polar semi-axis about its centre, tangent
 * at the pit); 3 mm of pan spans the macula and floats 0.1 mm off the retina. The opening is the
 * pupil at rest: its plane (z -4.4) 18.6 mm up the axis, 2 mm in radius.
 * The ganglion cell (the Cells layer's): its nucleus, 0.5 mm off the pit. A 20 µm extent arrives
 * 0.19 mm off, the soma and its dendrites; the 30 µm standoff fills the view with the soma, and
 * 0.4 mm of pan reaches the cone's body. It sits in the retina, so it has no bowl or opening: the
 * way in is the fovea's (`via`).
 */
export const SITE_FRAMES: readonly SiteFrame[] = [
  {
    id: 'fovea' as SurfaceSiteId,
    rootHostId: EYE_BODY_ID,
    pointRootM: [
      (EYE_FOVEA_PIT.pointMm[0] - EYE_CENTRE_MM[0]) / MM_PER_M,
      (EYE_FOVEA_PIT.pointMm[1] - EYE_CENTRE_MM[1]) / MM_PER_M,
      (EYE_FOVEA_PIT.pointMm[2] - EYE_CENTRE_MM[2]) / MM_PER_M,
    ],
    upRoot: EYE_FOVEA_PIT.inward,
    extentM: 0.3e-3,
    standoffRadii: 1.5,
    releaseRangeM: 13e-3,
    opening: { rangeM: 18.6e-3, radiusM: 2e-3 },
    bowlRadiusM: (RETINA_SEMI_AXIS_Z_MM - RETINA_CLEARANCE_MM) / MM_PER_M,
    panRadiusM: 3e-3,
  },
  {
    id: 'ganglion' as SurfaceSiteId,
    rootHostId: EYE_BODY_ID,
    pointRootM: [0, 1, 2].map((i) => (EYE_FROM_CELL[i]![3] - EYE_CENTRE_MM[i]!) / MM_PER_M) as Vec3,
    // The cell's +y, toward the vitreous: the retina's inward normal there, 10° off the axis.
    upRoot: normalize3([EYE_FROM_CELL[0][1], EYE_FROM_CELL[1][1], EYE_FROM_CELL[2][1]]),
    extentM: 20e-6,
    standoffRadii: 1.5,
    panRadiusM: 0.4e-3,
    via: 'fovea' as SurfaceSiteId,
    layer: 'cells',
  },
];
