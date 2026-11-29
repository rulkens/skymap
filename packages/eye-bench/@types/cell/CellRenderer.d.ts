import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeView } from '../../../../src/layers/eye/globe/@types/EyeView';
import type { ChromatinCube } from '../chromatin/ChromatinCube';
import type { CellDrawFlags } from './CellDrawFlags';
import type { CellGeometry } from './CellGeometry';
import type { NeighbourPart } from './NeighbourPart';

/** A baked cell file's renderer (`createCellRenderer`), drawn into the bench's scene pass. */
export type CellRenderer = {
  /** The eye's light: the analytic windows (null) or an environment, turned about +y. */
  readonly setLight: (environment: EyeEnvironment | null, rotationRad: number) => void;
  /** `view` in the frame the cell is lit in (the eye's mm, or the cell scene's µm); its pupil is
   * not read. `clipFromCell` takes the file's own µm to clip space, `view.viewProj` when the two
   * frames are one. */
  readonly draw: (
    pass: GPURenderPassEncoder,
    view: Omit<EyeView, 'pupilRadiusMm'>,
    flags: CellDrawFlags,
    clipFromCell?: Float32Array,
  ) => void;
  /** Builds the chromatin for this file's nucleus the first time; a file without one ignores it. */
  readonly setChromatin: (cube: ChromatinCube) => void;
  /** Builds the neighbour cells (`NEIGHBOUR_PARTS`, this file's frame) the first time: ghosts drawn
   * before this file's own films while `flags.neighbours` is on. */
  readonly setNeighbours: (geometry: CellGeometry, parts: readonly NeighbourPart[]) => void;
  readonly destroy: () => void;
};
