import type { EyeIrisMargin } from './EyeIrisMargin';
import type { EyeLensFront } from './EyeLensFront';
import type { EyeMeshPart } from './EyeMeshPart';

/** What the eye renderer draws from outside: two meshes and the surfaces it traces to. */
export type EyeGeometry = {
  readonly cornea: EyeMeshPart;
  readonly sclera: EyeMeshPart;
  /** The iris front's z (mm) at the radii `irisProfile.constants.ts` names. */
  readonly irisProfileZ: Float32Array;
  /** The iris front's outermost radius (mm): its root, where the iris map ends. */
  readonly irisRootRadiusMm: number;
  readonly irisMargin: EyeIrisMargin;
  readonly lensFront: EyeLensFront;
};
