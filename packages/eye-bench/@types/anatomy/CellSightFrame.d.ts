import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../shared/src/@types/math/Vec4';
import type { CellDrawFlags } from '../../../../src/layers/retinalCells/chain/@types/CellDrawFlags';
import type { CellOccluder } from './CellOccluder';

/** What decides this frame whether a cell anchor shows (`isCellAnchorShown`), in the file's µm. */
export type CellSightFrame = {
  readonly parts: CellDrawFlags['parts'];
  /** The cut as `cutInCell` gives it, all zero for none. */
  readonly cut: Readonly<Vec4>;
  readonly cameraUm: Readonly<Vec3>;
  /** The least bounding radius shown per µm of distance from the camera: the size rule. */
  readonly minRadiusPerUm: number;
  readonly occluders: readonly CellOccluder[];
};
