import type { EyeEnvironment } from '../../../../src/layers/eye/globe/@types/EyeEnvironment';
import type { EyeView } from '../../../../src/layers/eye/globe/@types/EyeView';
import type { CellDrawFlags } from './CellDrawFlags';

/** The cell scene's renderer (`createCellRenderer`), drawn into the bench's scene pass. */
export type CellRenderer = {
  /** The eye's light: the analytic windows (null) or an environment, turned about +y. */
  readonly setLight: (environment: EyeEnvironment | null, rotationRad: number) => void;
  /** `view` in micrometres; its pupil is not read. */
  readonly draw: (
    pass: GPURenderPassEncoder,
    view: Omit<EyeView, 'pupilRadiusMm'>,
    flags: CellDrawFlags,
  ) => void;
  readonly destroy: () => void;
};
