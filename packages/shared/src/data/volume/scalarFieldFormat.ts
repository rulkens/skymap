/**
 * SCFD v4 — one self-describing scalar or vector cube per file, no sidecar. Palette and density
 * scale are presentation and live on each field's source row. Other versions are rejected with a
 * "regenerate" hint (a FormatVersionError, so the retry policy gives up); re-run the builder and
 * re-sync R2 in lockstep with the deploy. Little-endian; 96-byte header, then
 * Nx*Ny*Nz*channels f16 voxels (raw Uint16 bits), x-fastest, channels interleaved per cell.
 *
 *   0 magic "SCFD" · 4 version u32 = 4 · 8 dims u32×3 · 20 dtype u8 (0 = f16)
 *  21 value_kind u8 (0 scalar in [0,1], 1 velocity + δ) · 22 channels u8 (1 | 4)
 *  23 frame_kind u8 (FRAME_KIND_TO_ID) · 24 origin f32×3 · 36 voxel_size f32 (both in `unit`)
 *  40 rotation f32×4 (x, y, z, w) · 56 value_min f32 · 60 value_max f32 (δ range when kind 1)
 *  64 speed_max · 68 speed_p99 · 72 delta_p99 f32 (km/s, km/s, δ; kind 1 only, else zero)
 *  76 unit u8 (index into VOLUME_UNIT_ORDER) · 77..95 reserved, zero
 *
 * The velocity stats are cross-channel (a speed is no one component's range), so they ride the
 * header, gated by value_kind so a scalar reader never reads them.
 */

import type { ScalarCube } from '../../@types/data/volume/ScalarCube';
import type { ScalarFieldFrameKind } from '../../@types/data/volume/ScalarFieldFrameKind';
import type { Vec3 } from '../../@types/math/Vec3';
import type { Vec4 } from '../../@types/math/Vec4';
import { FormatVersionError } from '../formatVersionError';
import { VOLUME_UNIT_ORDER } from './volumeUnitOrder';

const MAGIC = 0x44464353; // "SCFD" little-endian
const VERSION = 4;
export const SCFD_HEADER_BYTES = 96;

// Version-stamped folder: hashed data files are immutable (DEPLOY.md, "Cache-Control
// + CORS"), so a version bump writes new logical names rather than fighting a cache,
// and the old files stay on R2 for tabs still on the old manifest.
export const SCALAR_FIELD_DATA_PREFIX = `scalar-field/v${VERSION}`;

// Exported for shellMeshFormat.ts: the `.shell` format's frame byte reuses
// this numbering rather than declaring its own, so the two formats can never
// disagree on what the byte means.
export const FRAME_KIND_TO_ID: Record<ScalarFieldFrameKind, number> = {
  'supergalactic-cartesian': 0,
  'equatorial-cartesian': 1,
  galactic: 2,
};

export const ID_TO_FRAME_KIND: ReadonlyArray<ScalarFieldFrameKind> = [
  'supergalactic-cartesian',
  'equatorial-cartesian',
  'galactic',
];

/**
 * Encode a `ScalarCube` to an ArrayBuffer.  Pure — no I/O.
 *
 * Voxels are stored as raw Uint16 (f16 bit patterns), x-fastest, channels
 * interleaved per cell, matching the on-disk layout that the WebGPU
 * `r16float` / `rgba16float` 3D texture upload expects.  We copy the
 * Uint16Array bytes verbatim — no per-element conversion.
 *
 * Throws on a length mismatch between `cube.voxels` and
 * `dims[0]*dims[1]*dims[2]*channels`.
 *
 * The `value_kind` byte is *derived*, not passed: it is `1` iff
 * `cube.velocityStats` is present and `0` otherwise.  Tying the discriminator
 * to the presence of the stats keeps a single source of truth — there's no way
 * to produce a header claiming value_kind=1 with no stats, or vice versa.  We
 * additionally require that `velocityStats` only appears on a 4-channel cube
 * (the stats describe a velocity vector; a 1-channel scalar has none), and
 * throw a clear error otherwise rather than writing a self-contradictory
 * header.
 */
export function encodeScalarField(cube: ScalarCube): ArrayBuffer {
  const expectedVoxels = cube.dims[0] * cube.dims[1] * cube.dims[2] * cube.channels;
  if (cube.voxels.length !== expectedVoxels) {
    throw new Error(
      `encodeScalarField: voxel count ${cube.voxels.length} does not match Nx*Ny*Nz*channels = ${expectedVoxels}`,
    );
  }
  if (cube.velocityStats !== undefined && cube.channels !== 4) {
    throw new Error(
      `encodeScalarField: velocityStats is only valid on a 4-channel velocity field, but channels = ${cube.channels}`,
    );
  }
  const buf = new ArrayBuffer(SCFD_HEADER_BYTES + cube.voxels.byteLength);
  const dv = new DataView(buf);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, VERSION, true);
  dv.setUint32(8, cube.dims[0], true);
  dv.setUint32(12, cube.dims[1], true);
  dv.setUint32(16, cube.dims[2], true);
  dv.setUint8(20, 0); // dtype = f16 (the only dtype supported)
  // value_kind: 0 = pre-normalised scalar, 1 = velocity + overdensity field.
  // Derived from velocityStats presence so the two can never disagree.
  dv.setUint8(21, cube.velocityStats !== undefined ? 1 : 0);
  dv.setUint8(22, cube.channels); // 1 = r16float, 4 = rgba16float
  dv.setUint8(23, FRAME_KIND_TO_ID[cube.frameKind]);
  dv.setFloat32(24, cube.origin[0], true);
  dv.setFloat32(28, cube.origin[1], true);
  dv.setFloat32(32, cube.origin[2], true);
  dv.setFloat32(36, cube.voxelSize, true);
  dv.setFloat32(40, cube.rotation[0], true);
  dv.setFloat32(44, cube.rotation[1], true);
  dv.setFloat32(48, cube.rotation[2], true);
  dv.setFloat32(52, cube.rotation[3], true);
  dv.setFloat32(56, cube.valueMin, true); // = δ_min when value_kind = 1
  dv.setFloat32(60, cube.valueMax, true); // = δ_max when value_kind = 1
  if (cube.velocityStats !== undefined) {
    // Velocity field: fold the three cross-channel normalisation stats into
    // the reserved region (offsets 64/68/72).  Byte 64 was `density_scale`
    // in v1 and reserved since v2; the value_kind discriminator means a
    // scalar reader still sees zero there and never mis-reads these slots.
    dv.setFloat32(64, cube.velocityStats.speedKmsMax, true);
    dv.setFloat32(68, cube.velocityStats.speedKmsP99, true);
    dv.setFloat32(72, cube.velocityStats.deltaP99, true);
  }
  const unitId = VOLUME_UNIT_ORDER.indexOf(cube.unit);
  // setUint8(-1) would write 255 silently: a unit missing from the order table is a bug here.
  if (unitId === -1) throw new Error(`encodeScalarField: unit ${cube.unit} has no SCFD id`);
  dv.setUint8(76, unitId);
  // For value_kind = 0 (scalar density) bytes 64..75 stay zero — relying on
  // ArrayBuffer's zero-init.  Bytes 77..95 are reserved for both kinds;
  // future extensions land there without bumping the version, as long as
  // decoders skip them unconditionally.

  // Voxel array follows the header.  Source is Uint16Array of f16 bits
  // — copy bytes directly, no per-element conversion.
  new Uint8Array(buf, SCFD_HEADER_BYTES).set(
    new Uint8Array(cube.voxels.buffer, cube.voxels.byteOffset, cube.voxels.byteLength),
  );
  return buf;
}

/**
 * Decode an ArrayBuffer to a `ScalarCube`.  Throws on:
 *   - bad magic (not an SCFD file)
 *   - unsupported version (with a "regenerate" hint, matching the filament
 *     decoder's style so operators know what command to run).  v1–v3 files
 *     are rejected outright: each bump changed what a header byte means.
 *   - unknown frame_kind or unit byte
 *   - unsupported channel count (anything other than 1 or 4)
 *   - unknown value_kind byte (anything other than 0 or 1)
 *   - byte-length mismatch between header dims/channels and actual buffer size
 *
 * When value_kind = 1 the decoded cube carries `velocityStats` read from the
 * reserved region; when value_kind = 0 `velocityStats` is omitted (undefined).
 *
 * Voxels are copied into a freshly-owned `Uint16Array` so the caller can
 * hold it independent of the source ArrayBuffer's lifetime.
 */
export function decodeScalarField(buf: ArrayBuffer): ScalarCube {
  if (buf.byteLength < SCFD_HEADER_BYTES) {
    throw new Error(
      `decodeScalarField: buffer too small (${buf.byteLength} < ${SCFD_HEADER_BYTES})`,
    );
  }
  const dv = new DataView(buf);
  const magic = dv.getUint32(0, true);
  if (magic !== MAGIC) {
    throw new Error(`decodeScalarField: bad magic 0x${magic.toString(16)} (expected SCFD)`);
  }
  const version = dv.getUint32(4, true);
  if (version !== VERSION) {
    throw new FormatVersionError(
      'scalar field',
      version,
      VERSION,
      `decodeScalarField: unsupported version ${version} (expected ${VERSION}); regenerate the cube via the dataset's build pipeline`,
    );
  }
  const dims: Vec3 = [dv.getUint32(8, true), dv.getUint32(12, true), dv.getUint32(16, true)];
  const dtype = dv.getUint8(20);
  if (dtype !== 0) {
    throw new Error(`decodeScalarField: unsupported dtype ${dtype} (f16 only)`);
  }
  // `getUint8` is typed `number`, so an explicit narrow to the `1 | 4`
  // union the ScalarCube field demands is needed — TS won't infer it from
  // the inequality guard alone.  We branch rather than cast so the union is
  // proven, not asserted.
  const channelsByte = dv.getUint8(22);
  let channels: 1 | 4;
  if (channelsByte === 1) {
    channels = 1;
  } else if (channelsByte === 4) {
    channels = 4;
  } else {
    throw new Error(`decodeScalarField: unsupported channel count ${channelsByte} (1 or 4 only)`);
  }
  // value_kind discriminates a plain scalar (0) from a velocity + overdensity
  // field (1).  It gates whether the reserved region holds velocity stats —
  // read it before the stat slots so a scalar cube never interprets stale
  // bytes.  Any other value is out of contract and rejected.
  const valueKind = dv.getUint8(21);
  if (valueKind !== 0 && valueKind !== 1) {
    throw new Error(
      `decodeScalarField: unknown value_kind ${valueKind} (0 = scalar, 1 = velocity field)`,
    );
  }
  const frameKindIdx = dv.getUint8(23);
  const frameKind = ID_TO_FRAME_KIND[frameKindIdx];
  if (frameKind === undefined) {
    throw new Error(`decodeScalarField: unknown frameKind id ${frameKindIdx}`);
  }
  const unitIdx = dv.getUint8(76);
  const unit = VOLUME_UNIT_ORDER[unitIdx];
  if (unit === undefined) {
    throw new Error(`decodeScalarField: unknown unit id ${unitIdx}`);
  }
  const origin: Vec3 = [dv.getFloat32(24, true), dv.getFloat32(28, true), dv.getFloat32(32, true)];
  const voxelSize = dv.getFloat32(36, true);
  const rotation: Vec4 = [
    dv.getFloat32(40, true),
    dv.getFloat32(44, true),
    dv.getFloat32(48, true),
    dv.getFloat32(52, true),
  ];
  const valueMin = dv.getFloat32(56, true);
  const valueMax = dv.getFloat32(60, true);
  // Velocity stats live in the reserved region only when value_kind = 1.
  // Read them here (not below) so the cube assembly stays a single return.
  const velocityStats =
    valueKind === 1
      ? {
          speedKmsMax: dv.getFloat32(64, true),
          speedKmsP99: dv.getFloat32(68, true),
          deltaP99: dv.getFloat32(72, true),
        }
      : undefined;

  const expectedVoxels = dims[0] * dims[1] * dims[2] * channels;
  const expectedBytes = SCFD_HEADER_BYTES + expectedVoxels * 2;
  if (buf.byteLength !== expectedBytes) {
    throw new Error(
      `decodeScalarField: byte length ${buf.byteLength} does not match expected ${expectedBytes} for dims ${dims.join('x')} × ${channels} channels`,
    );
  }
  // Copy the voxels into a freshly-owned buffer so the caller can hold
  // it independent of the underlying ArrayBuffer's lifetime (matches the
  // GalaxyCatalog decoder's contract).
  const voxels = new Uint16Array(expectedVoxels);
  voxels.set(new Uint16Array(buf, SCFD_HEADER_BYTES, expectedVoxels));

  // Decoded cube is data-only; presentation defaults flow through the
  // field's source row at registration time.
  return {
    dims,
    channels,
    voxels,
    frameKind,
    unit,
    origin,
    voxelSize,
    rotation,
    valueMin,
    valueMax,
    // Spread conditionally so a scalar cube omits the key entirely rather
    // than carrying an explicit `undefined` — keeps `'velocityStats' in cube`
    // an honest presence check, mirroring the encoder's derive-from-presence.
    ...(velocityStats !== undefined ? { velocityStats } : {}),
  };
}
