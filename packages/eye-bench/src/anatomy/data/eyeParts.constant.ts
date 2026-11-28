import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { AnatomyFrame } from '../../../@types/anatomy/AnatomyFrame';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyePart } from '../../../@types/anatomy/EyePart';
import { PUPIL_RADIUS_REST_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { dilatedIrisRadius } from '../utils/dilatedIrisRadius';
import { directionFromPolar } from '../utils/directionFromPolar';
import { irisFrontZ } from '../utils/irisFrontZ';
import { surfacePointAt } from '../utils/surfacePointAt';
import { surfacePointToward } from '../utils/surfacePointToward';

const DEG = Math.PI / 180;
const AXIS: Vec3 = [0, 0, 1];
/** Where the collarette and the anterior-chamber anchor sit on the iris at the rest pupil, mm from the axis. */
const COLLARETTE_REST_MM = 3.5;
/** The iris's own surface and the rest of the front half lie above this z, mm. */
const FRONT_Z_MM = -6;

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

/**
 * EYE_PARTS — the parts the bench names, in the order they are laid out; the one place to add one
 * (the interior parts come later). An anchor is a 3D point in eye mm taken from the loaded model,
 * or from a fit of it, so a label follows the camera; the pupil's follow the pupil slider.
 */
export const EYE_PARTS: readonly EyePart[] = [
  {
    id: 'cornea',
    name: 'Cornea',
    anchor: (frame) => surfacePointAt(frame.geometry.cornea, 3, 100 * DEG, FRONT_Z_MM),
  },
  {
    id: 'limbus',
    name: 'Limbus',
    anchor: (frame) => surfacePointAt(frame.geometry.cornea, 6.4, -5 * DEG, FRONT_Z_MM),
  },
  {
    id: 'sclera',
    name: 'Sclera',
    anchor: (frame) => onSclera(frame, directionFromPolar(58 * DEG, -40 * DEG)),
  },
  {
    id: 'vessels',
    name: 'Conjunctival vessels',
    anchor: (frame) =>
      onSclera(frame, frame.vesselDirection ?? directionFromPolar(50 * DEG, 25 * DEG)),
  },
  {
    id: 'iris',
    name: 'Iris',
    anchor: (frame, pupilMm) =>
      onIris(frame, pupilMm, 0.5 * (PUPIL_RADIUS_REST_MM + frame.geometry.irisRootRadiusMm), -65),
  },
  {
    id: 'collarette',
    name: 'Collarette',
    anchor: (frame, pupilMm) => onIris(frame, pupilMm, COLLARETTE_REST_MM, 55),
  },
  {
    id: 'pupil',
    name: 'Pupil',
    anchor: (frame) => ({
      at: [0, 0, frame.geometry.irisMargin.centreZMm],
      normal: AXIS,
      behindCornea: true,
    }),
  },
  {
    id: 'pupillaryMargin',
    name: 'Pupillary margin',
    anchor: (frame, pupilMm) => {
      const rimMm = pupilRemap(pupilMm, frame.geometry.irisRootRadiusMm).pupilRadiusMm;
      return {
        at: [
          -rimMm * Math.cos(20 * DEG),
          -rimMm * Math.sin(20 * DEG),
          frame.geometry.irisMargin.centreZMm,
        ],
        normal: AXIS,
        behindCornea: true,
      };
    },
  },
  {
    id: 'anteriorChamber',
    name: 'Anterior chamber',
    anchor: (frame, pupilMm) => {
      const cornea = surfacePointAt(frame.geometry.cornea, 3.5, 150 * DEG, FRONT_Z_MM);
      const iris = onIris(frame, pupilMm, COLLARETTE_REST_MM, 150);
      return {
        at: [iris.at[0], iris.at[1], 0.5 * (cornea.at[2] + iris.at[2])],
        normal: AXIS,
        behindCornea: true,
      };
    },
  },
  {
    id: 'lens',
    name: 'Lens',
    anchor: (frame) => {
      const { centreZMm, radiusMm } = frame.geometry.lensFront;
      const r = 1.1;
      return {
        at: [0, -r, centreZMm + Math.sqrt(radiusMm ** 2 - r ** 2)],
        normal: AXIS,
        behindCornea: true,
      };
    },
  },
];
