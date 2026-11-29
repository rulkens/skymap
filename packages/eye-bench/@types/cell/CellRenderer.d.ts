import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeView } from '../../../../src/layers/eye/globe/@types/EyeView';
import type { CellDrawFlags } from './CellDrawFlags';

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
  readonly destroy: () => void;
};
