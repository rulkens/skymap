import type { Vec3 } from '../../math/Vec3';
import type { Vec4 } from '../../math/Vec4';
import type { PackedTraceInputLayout } from '../../../utils/volume/packLogTraceVoxels';
import type { ScalarFieldFrameKind } from './ScalarFieldFrameKind';

/**
 * TraceSidecarFile — the `polyphy-trace` v1 sidecar JSON as it sits on disk (snake_case keys),
 * beside a `.npy` trace export. `P` is the producer's provenance block: sidecars from the
 * PolyPhy fork carry a different one or none, so readers stay on the default and narrow on
 * `provenance.producer` before trusting a producer's own type.
 */
export type TraceSidecarFile<P = Readonly<Record<string, unknown>>> = {
  readonly format: 'polyphy-trace';
  readonly version: 1;
  readonly dims: Vec3;
  readonly origin_mpc: Vec3;
  readonly voxel_size_mpc: Vec3;
  readonly rotation?: Readonly<Vec4>;
  readonly voxel_order?: PackedTraceInputLayout;
  readonly frame: ScalarFieldFrameKind;
  readonly value_units?: string;
  readonly provenance?: P;
};
