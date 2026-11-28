import type { EyePlainLook } from './EyePlainLook';
import type { EyeSurface } from '../geometry/EyeSurface';

/** One mesh of a plain sub-layer: the surfaces merged into it and the look they share. */
export type EyePlainPiece = {
  readonly label: string;
  readonly surfaces: readonly EyeSurface[];
  readonly look: EyePlainLook;
};
