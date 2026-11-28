import type { LayerBody } from '../../../@types/engine/layer/LayerBody';
import { meshBody } from '../../../data/bodies/makers/meshBody';
import { asSceneBodyId } from '../../../utils/scene/asSceneBodyId';
import { asSurfaceSiteId } from '../../../utils/scene/asSurfaceSiteId';
import { buildEyeMesh } from '../globe/load/buildEyeMesh';
import { EYE_LIFT_M, EYE_RADIUS_M } from '../globe/data/eye.constants';

/** At the Søndermarken scan's centre, where `probeSphereSoendermarken` sits. A `resting` seat
 * lifted one radius puts the globe's bottom on the ground, `EYE_LIFT_M` more floats it there.
 * Surface-locked so mesh +Z, the pupil, is the ground's up: unrotated, +Z is the celestial pole. */
export const EYE: LayerBody = {
  body: meshBody({
    id: 'eye',
    label: 'Eye',
    meshKey: 'eye',
    generated: {
      buildMesh: buildEyeMesh,
      boundingRadiusM: EYE_RADIUS_M,
      albedo: [0.8, 0.78, 0.74],
    },
  }),
  position: {
    kind: 'site',
    site: {
      id: asSurfaceSiteId('eye'),
      hostId: asSceneBodyId('earth'),
      latDeg: 55.670015,
      lonDeg: 12.524611,
      altitudeM: EYE_RADIUS_M + EYE_LIFT_M,
      seat: 'resting',
    },
  },
  rotation: { kind: 'surfaceLocked', id: 'eye', headingDeg: 0 },
};
