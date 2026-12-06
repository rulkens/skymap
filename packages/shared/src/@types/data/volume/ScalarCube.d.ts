/**
 * ScalarCube: runtime form of a `SCFD` v4 binary (layout in scalarFieldFormat.ts).
 * `voxels` is x-fastest and holds raw f16 bits as Uint16, so the WebGPU 3D texture upload
 * takes them with no conversion. `channels` (1 scalar, 4 vector) is data, not presentation:
 * it sizes the voxel array and picks the texture format.
 */

import type { Vec3 } from '../../math/Vec3';
import type { Vec4 } from '../../math/Vec4';
import type { ScalarFieldFrameKind } from './ScalarFieldFrameKind';
import type { VolumeUnit } from './VolumeUnit';

export type ScalarCube = {
  /** Voxel grid dimensions; x-fastest. */
  readonly dims: Vec3;
  /**
   * Voxel components per cell: 1 → `r16float` scalar, 4 → `rgba16float`
   * vector.  These are the only two values the format admits.
   */
  readonly channels: 1 | 4;
  /**
   * Raw f16 voxels as Uint16,
   * length = dims[0] * dims[1] * dims[2] * channels (interleaved per cell).
   */
  readonly voxels: Uint16Array;
  /** Coordinate frame the cube lives in.  Renderer maps this to world. */
  readonly frameKind: ScalarFieldFrameKind;
  /** The unit of `origin` and `voxelSize`, as the file wrote them; loaders convert to Mpc. */
  readonly unit: VolumeUnit;
  /** Position of voxel (0,0,0) corner in `frameKind`'s coords, in `unit`. */
  readonly origin: Vec3;
  /** Edge length of one cubic voxel, in `unit`. */
  readonly voxelSize: number;
  /** Unit quaternion (x, y, z, w) applied in the native frame. */
  readonly rotation: Vec4;
  /** Diagnostic for raw sources. On a velocity field these double as the δ range. */
  readonly valueMin: number;
  readonly valueMax: number;
  /**
   * Only on a 4-channel velocity + overdensity field (`value_kind = 1`); the encoder rejects
   * it on any other channel count. Cross-channel stats a per-channel range can't express.
   */
  readonly velocityStats?: {
    readonly speedKmsMax: number;
    readonly speedKmsP99: number;
    readonly deltaP99: number;
  };
};
