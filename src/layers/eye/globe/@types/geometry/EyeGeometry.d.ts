import type { EyeIrisMargin } from './EyeIrisMargin';
import type { EyeLensFront } from './EyeLensFront';
import type { EyeMeshPart } from './EyeMeshPart';
import type { EyeSubLayerId } from '../subLayers/EyeSubLayerId';
import type { EyeSurface } from './EyeSurface';

/** What the eye renderer draws from outside: the meshes and the surfaces it traces to. */
export type EyeGeometry = {
  /** The outer shell's cornea primitive. */
  readonly cornea: EyeMeshPart;
  /** The rest of the outer shell as one mesh: sclera, optic nerve sheath and the nerve's cut. */
  readonly sclera: EyeMeshPart;
  /** Every primitive of the nodes each sub-layer owns; empty where the file has none of them. */
  readonly surfaces: Readonly<Record<EyeSubLayerId, readonly EyeSurface[]>>;
  /** The iris front's z (mm) at the radii `irisProfile.constants.ts` names. */
  readonly irisProfileZ: Float32Array;
  /** The iris front's outermost radius (mm): its root, where the iris map ends. */
  readonly irisRootRadiusMm: number;
  readonly irisMargin: EyeIrisMargin;
  readonly lensFront: EyeLensFront;
};
