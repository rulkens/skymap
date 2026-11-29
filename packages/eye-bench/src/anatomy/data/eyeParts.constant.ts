import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { AnatomyFrame } from '../../../@types/anatomy/AnatomyFrame';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyePart } from '../../../@types/anatomy/EyePart';
import type { EyeSubLayerId } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeSubLayerId';
import {
  EYE_GLB_NODES,
  EYE_MUSCLE_BELLY_MATERIAL,
} from '../../../../../src/layers/eye/globe/data/eyeGlbNodes.constants';
import type { EyeRetinaWallFrame } from '../../../../../src/layers/eye/globe/@types/retinaOct/EyeRetinaWallFrame';
import { EYE_FOVEA_PIT } from '../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import { retinaWallFrame } from '../../../../../src/layers/eye/globe/utils/retinaOct/retinaWallFrame';
import { PUPIL_RADIUS_REST_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { OPTIC_DISC_PHI_DEG, OPTIC_DISC_PSI_DEG } from './anatomy.constants';
import { dilatedIrisRadius } from '../utils/dilatedIrisRadius';
import { directionFromPolar } from '../utils/directionFromPolar';
import { irisFrontZ } from '../utils/irisFrontZ';
import { meshSectionAnchors } from '../utils/meshSectionAnchors';
import { ringSectionAnchors } from '../utils/ringSectionAnchors';
import { surfacePointAt } from '../utils/surfacePointAt';
import { surfacePointNearCentroid } from '../utils/surfacePointNearCentroid';
import { surfacePointsAlong } from '../utils/surfacePointsAlong';
import { surfacePointToward } from '../utils/surfacePointToward';

const DEG = Math.PI / 180;
const AXIS: Vec3 = [0, 0, 1];
/** Where the collarette and the anterior-chamber anchor sit on the iris at the rest pupil, mm from the axis. */
const COLLARETTE_REST_MM = 3.5;
/** The iris's own surface and the rest of the front half lie above this z, mm. */
const FRONT_Z_MM = -6;
/** Slices along a muscle or the nerve, two anchors each. */
const TUBE_BANDS = 3;
/** The cornea's and the lens's ring of candidates; one more follows it near the apex. */
const FRONT_RING = 6;

/** `count` anchors evenly round the optical axis, `at` given each one's azimuth in degrees. */
const ring = (count: number, at: (azimuthDeg: number) => EyeAnchor): EyeAnchor[] =>
  Array.from({ length: count }, (_, k) => at((360 * k) / count));

/** A ring part's section: its own anchors are its ring. */
const ringSection: EyePart['section'] = (anchors, _frame, _pupilMm, clipPlane) =>
  ringSectionAnchors(anchors, clipPlane);
/** A part that names one place: the cut crosses it only there, and `cutFaceTwinsOf` twins that anchor. */
const noSection: EyePart['section'] = () => [];

/** The pupillary margin's ring at the rim's front, where the pupil anchor's plane is too. */
const marginRing = (frame: AnatomyFrame, pupilMm: number): EyeAnchor[] => {
  const { centreZMm, tubeRadiusMm } = frame.geometry.irisMargin;
  const rMm = pupilRemap(pupilMm, frame.geometry.irisRootRadiusMm).pupilRadiusMm + tubeRadiusMm;
  return ring(8, (az) => ({
    at: [rMm * Math.cos(az * DEG), rMm * Math.sin(az * DEG), centreZMm + tubeRadiusMm],
    normal: AXIS,
    behindCornea: true,
  }));
};

/** A point on the iris's tissue that sat `restRadiusMm` out at the rest pupil: dilation moves it to
 * the radius the renderer's remap gives, and the front profile is read at the rest radius it carries. */
const onIris = (
  frame: AnatomyFrame,
  pupilMm: number,
  restRadiusMm: number,
  azimuthDeg: number,
): EyeAnchor => {
  const a = azimuthDeg * DEG;
  const radiusMm = dilatedIrisRadius(restRadiusMm, pupilMm, frame.geometry.irisRootRadiusMm);
  return {
    at: [
      radiusMm * Math.cos(a),
      radiusMm * Math.sin(a),
      irisFrontZ(frame.geometry.irisProfileZ, restRadiusMm),
    ],
    normal: AXIS,
    behindCornea: true,
  };
};

/** The sclera's surface in the direction `polar`, `azimuth` from the globe centre. */
const onSclera = (frame: AnatomyFrame, direction: Vec3): EyeAnchor =>
  surfacePointToward(frame.geometry.sclera, EYE_CENTRE_MM, direction);

/** A GLB node's own surfaces, or only its belly where it has one: the pale tendon would pull an
 * anchor toward the globe. */
const nodeSurfaces = (frame: AnatomyFrame, subLayer: EyeSubLayerId, node: string) => {
  const own = frame.geometry.surfaces[subLayer].filter((surface) => surface.node === node);
  const belly = own.filter((surface) => surface.material === EYE_MUSCLE_BELLY_MATERIAL);
  return belly.length > 0 ? belly : own;
};

/** A point on the model's smooth retina; its inward normal is the side a viewer sees it from. */
const onRetinaWall = (wall: EyeRetinaWallFrame): EyeAnchor => ({
  at: wall.pointMm,
  normal: wall.inward,
});

/** A muscle: anchors along its belly. */
const musclePart = (id: string, name: string, node: string): EyePart => ({
  id,
  name,
  subLayer: 'muscles',
  anchors: (frame) =>
    surfacePointsAlong(nodeSurfaces(frame, 'muscles', node), EYE_CENTRE_MM, TUBE_BANDS),
  section: (_anchors, frame, _pupilMm, clipPlane) =>
    meshSectionAnchors(nodeSurfaces(frame, 'muscles', node), clipPlane),
});

/** The trochlea or the annulus: small, so one anchor at the mesh point nearest its centroid. */
const nodePart = (id: string, name: string, node: string): EyePart => ({
  id,
  name,
  subLayer: 'muscles',
  anchors: (frame) => [surfacePointNearCentroid(nodeSurfaces(frame, 'muscles', node))],
  section: (_anchors, frame, _pupilMm, clipPlane) =>
    meshSectionAnchors(nodeSurfaces(frame, 'muscles', node), clipPlane),
});

/**
 * EYE_PARTS — the parts the bench names, in the order they are laid out; the one place to add one
 * (the interior parts come later). An anchor is a 3D point in eye mm taken from the loaded model,
 * or from a fit of it, so a label follows the camera; the pupil's follow the pupil slider. An area
 * part spreads its candidates over its surface, a ring part along its ring; the iris-margin ones
 * sit at the rim's front, so the plane `labelOpeningsOf` closes the pupil with does not hide them.
 * Through a cut a part is seen in section, which its surface normals cannot face: `section` adds
 * candidates where the plane crosses it, analytic for a ring, the loops it cuts for a solid.
 */
export const EYE_PARTS: readonly EyePart[] = [
  {
    id: 'cornea',
    name: 'Cornea',
    subLayer: 'eyeball',
    anchors: (frame) => [
      ...ring(FRONT_RING, (az) => surfacePointAt(frame.geometry.cornea, 3, az * DEG, FRONT_Z_MM)),
      surfacePointAt(frame.geometry.cornea, 0.5, 0, FRONT_Z_MM),
    ],
    section: (anchors, frame, pupilMm, clipPlane) =>
      ringSection(anchors.slice(0, FRONT_RING), frame, pupilMm, clipPlane),
  },
  {
    id: 'limbus',
    name: 'Limbus',
    subLayer: 'eyeball',
    anchors: (frame) =>
      ring(8, (az) => surfacePointAt(frame.geometry.cornea, 6.4, az * DEG, FRONT_Z_MM)),
    section: ringSection,
  },
  {
    id: 'sclera',
    name: 'Sclera',
    subLayer: 'eyeball',
    anchors: (frame) => ring(8, (az) => onSclera(frame, directionFromPolar(60 * DEG, az * DEG))),
    section: ringSection,
  },
  {
    id: 'vessels',
    name: 'Conjunctival vessels',
    subLayer: 'eyeball',
    // One: the found vessel's own place; a spread of sclera points would mostly miss a vessel.
    anchors: (frame) => [
      onSclera(frame, frame.vesselDirection ?? directionFromPolar(50 * DEG, 25 * DEG)),
    ],
    section: noSection,
  },
  {
    id: 'iris',
    name: 'Iris',
    subLayer: 'iris',
    anchors: (frame, pupilMm) =>
      ring(8, (az) =>
        onIris(frame, pupilMm, 0.5 * (PUPIL_RADIUS_REST_MM + frame.geometry.irisRootRadiusMm), az),
      ),
    section: ringSection,
  },
  {
    id: 'collarette',
    name: 'Collarette',
    subLayer: 'iris',
    anchors: (frame, pupilMm) => ring(8, (az) => onIris(frame, pupilMm, COLLARETTE_REST_MM, az)),
    section: ringSection,
  },
  {
    id: 'pupil',
    name: 'Pupil',
    subLayer: 'iris',
    anchors: (frame) => {
      const { centreZMm, tubeRadiusMm } = frame.geometry.irisMargin;
      return [{ at: [0, 0, centreZMm + tubeRadiusMm], normal: AXIS, behindCornea: true }];
    },
    // The hole the rim rings: the cut crosses it on the chord between the rim's two crossings.
    section: (_anchors, frame, pupilMm, clipPlane) => {
      const [a, b] = ringSectionAnchors(marginRing(frame, pupilMm), clipPlane);
      if (a === undefined || b === undefined) return [];
      const mid = (k: 0 | 1 | 2): number => 0.5 * (a.at[k] + b.at[k]);
      return [{ ...a, at: [mid(0), mid(1), mid(2)] }];
    },
  },
  {
    id: 'pupillaryMargin',
    name: 'Pupillary margin',
    subLayer: 'iris',
    anchors: marginRing,
    section: ringSection,
  },
  {
    id: 'anteriorChamber',
    name: 'Anterior chamber',
    subLayer: 'eyeball',
    anchors: (frame, pupilMm) =>
      ring(6, (az) => {
        const cornea = surfacePointAt(frame.geometry.cornea, 3.5, az * DEG, FRONT_Z_MM);
        const iris = onIris(frame, pupilMm, COLLARETTE_REST_MM, az);
        return {
          at: [iris.at[0], iris.at[1], 0.5 * (cornea.at[2] + iris.at[2])],
          normal: AXIS,
          behindCornea: true,
        };
      }),
    section: ringSection,
  },
  {
    id: 'lens',
    name: 'Lens',
    subLayer: 'lens',
    anchors: (frame) => {
      const { centreZMm, radiusMm } = frame.geometry.lensFront;
      const onFront = (r: number, az: number): EyeAnchor => ({
        at: [
          r * Math.cos(az * DEG),
          r * Math.sin(az * DEG),
          centreZMm + Math.sqrt(radiusMm ** 2 - r ** 2),
        ],
        normal: AXIS,
        behindCornea: true,
      });
      return [...ring(FRONT_RING, (az) => onFront(1.1, az)), onFront(0, 0)];
    },
    section: (anchors, frame, pupilMm, clipPlane) =>
      ringSection(anchors.slice(0, FRONT_RING), frame, pupilMm, clipPlane),
  },
  musclePart('medialRectus', 'Medial rectus', EYE_GLB_NODES.muscles[0]),
  musclePart('lateralRectus', 'Lateral rectus', EYE_GLB_NODES.muscles[1]),
  musclePart('superiorRectus', 'Superior rectus', EYE_GLB_NODES.muscles[2]),
  musclePart('inferiorRectus', 'Inferior rectus', EYE_GLB_NODES.muscles[3]),
  musclePart('superiorOblique', 'Superior oblique', EYE_GLB_NODES.muscles[4]),
  musclePart('inferiorOblique', 'Inferior oblique', EYE_GLB_NODES.muscles[5]),
  nodePart('trochlea', 'Trochlea', EYE_GLB_NODES.trochlea),
  nodePart('annulus', 'Annulus of Zinn', EYE_GLB_NODES.annulus),
  {
    id: 'retina',
    name: 'Retina',
    subLayer: 'retina',
    anchors: (frame) =>
      ring(8, (az) =>
        surfacePointToward(
          frame.geometry.surfaces.retina[0]!,
          EYE_CENTRE_MM,
          directionFromPolar(130 * DEG, az * DEG),
        ),
      ),
    section: ringSection,
  },
  {
    id: 'fovea',
    name: 'Fovea',
    subLayer: 'retina',
    anchors: () => [onRetinaWall(EYE_FOVEA_PIT)],
    section: noSection,
  },
  {
    id: 'opticDisc',
    name: 'Optic disc',
    subLayer: 'retina',
    anchors: () => [
      onRetinaWall(retinaWallFrame(OPTIC_DISC_PSI_DEG * DEG, OPTIC_DISC_PHI_DEG * DEG)),
    ],
    section: noSection,
  },
  {
    id: 'ciliaryBody',
    name: 'Ciliary body',
    subLayer: 'ciliary',
    anchors: (frame) =>
      ring(8, (az) =>
        surfacePointToward(
          frame.geometry.surfaces.ciliary[0]!,
          EYE_CENTRE_MM,
          directionFromPolar(75 * DEG, az * DEG),
        ),
      ),
    section: ringSection,
  },
  {
    id: 'opticNerve',
    name: 'Optic nerve',
    subLayer: 'eyeball',
    anchors: (frame) =>
      frame.geometry.opticNerve.length > 0
        ? surfacePointsAlong(frame.geometry.opticNerve, EYE_CENTRE_MM, TUBE_BANDS)
        : [onSclera(frame, directionFromPolar(172 * DEG, 0))],
    section: (_anchors, frame, _pupilMm, clipPlane) =>
      meshSectionAnchors(frame.geometry.opticNerve, clipPlane),
  },
];
