import type { McpmParams } from '../../@types/sim/McpmParams';
import type { GalaxyCatalogId } from '../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../shared/src/@types/math/Vec4';
import { DECAY_WG_EDGE } from '../sim/decayWgEdge.constant';
import { WORKBENCH_SOURCES } from '../catalog/workbenchSources.constant';
import { MCPM_PARAMS_VERSION } from './mcpmParamsVersion.constant';
import { MCPM_PARAM_KEYS } from './mcpmParamKeys.constant';
import { MCPM_PARAMS_FORMAT } from './mcpmParamsFormat.constant';
import { TIER_LADDER } from '../../../shared/src/data/tierLadder';
import type { Tier } from '../../../shared/src/@types/data/Tier';
import { TRACE_SIDECAR_FORMAT } from './traceSidecarFormat.constant';
import { traceSidecarToParamsFile } from './traceSidecarToParamsFile';
import type { ImportedParams } from '../../@types/params/ImportedParams';

// Mirrors buildRhizomeVolume.ts's own "Voxel-size spread assert" (rule 6): a
// hand-edited preset whose sizeMpc/dims/voxelSizeMpc no longer agree must
// fail HERE, before deriveGridBox's importedBox override hands a non-cubic
// box straight to the sim (autoFitGridBox's cubic-voxel invariant, T7).
const VOXEL_SPREAD_LIMIT = 0.005;

// Each message is shown to the user as is (FileActions), so it is plain copy
// naming the offending field as it is spelled in the file.
function fail(message: string): never {
  throw new Error(message);
}

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) fail(message);
  return value as Record<string, unknown>;
}

function num(obj: Record<string, unknown>, field: string): number {
  const v = obj[field];
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(`"${field}" must be a finite number.`);
  return v as number;
}

function vec3(obj: Record<string, unknown>, field: string): Vec3 {
  const v = obj[field];
  if (
    !Array.isArray(v) ||
    v.length !== 3 ||
    v.some((n) => typeof n !== 'number' || !Number.isFinite(n))
  ) {
    fail(`"${field}" must be an array of 3 finite numbers.`);
  }
  return v as Vec3;
}

// Quaternion magnitude tolerance: catches a hand-edited or drifted
// rotation here, before a non-unit quaternion reaches rotateVec3ByQuat and
// silently scales rather than rotates.
const QUAT_MAGNITUDE_TOLERANCE = 0.01;
const IDENTITY_ROTATION: Vec4 = [0, 0, 0, 1];

/** Optional field: absent ⇒ identity, the same backward-compat pattern
 * as `sources` — every sidecar/preset written before rotation existed stays
 * valid. Present ⇒ shape-checked as 4 finite numbers, then asserted unit-length
 * (the one property GridBox.rotation's rotateVec3ByQuat contract depends on). */
function vec4(obj: Record<string, unknown>, field: string): Vec4 {
  const v = obj[field];
  if (v === undefined) return IDENTITY_ROTATION;
  if (
    !Array.isArray(v) ||
    v.length !== 4 ||
    v.some((n) => typeof n !== 'number' || !Number.isFinite(n))
  ) {
    fail(`"${field}" must be an array of 4 finite numbers.`);
  }
  const [x, y, z, w] = v as Vec4;
  const magnitude = Math.sqrt(x * x + y * y + z * z + w * w);
  if (Math.abs(magnitude - 1) > QUAT_MAGNITUDE_TOLERANCE) {
    fail(`"${field}" must be a unit quaternion; its magnitude is ${magnitude.toFixed(4)}, not 1.`);
  }
  return v as Vec4;
}

/** Optional field: absent ⇒ undefined, "leave the tier alone". Present ⇒ one of the
 * tier select's own options (TIER_LADDER). */
function optionalTier(obj: Record<string, unknown>, field: string): Tier | undefined {
  const v = obj[field];
  if (v === undefined) return undefined;
  if (!TIER_LADDER.includes(v as Tier))
    fail(`"${field}" must be one of ${TIER_LADDER.join(', ')}.`);
  return v as Tier;
}

/** Optional field: absent ⇒ undefined, "leave selection unchanged". Present ⇒
 * validated in full against WORKBENCH_SOURCES, the one spelling of "which sources
 * exist" the Data-section toggles also key off — duplicates are tolerated, but any
 * id outside the ladder fails with the offending id named. */
function optionalSourceList(
  obj: Record<string, unknown>,
  field: string,
): readonly GalaxyCatalogId[] | undefined {
  const v = obj[field];
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) fail(`"${field}" must be an array of source ids.`);
  if (v.length > 0 && v.every((id) => typeof id === 'number')) {
    fail(
      `"${field}" holds numeric source codes from before source ids; re-export the preset from the current workbench.`,
    );
  }
  const known = new Set<GalaxyCatalogId>(WORKBENCH_SOURCES);
  for (const id of v) {
    if (typeof id !== 'string' || !known.has(id as GalaxyCatalogId)) {
      fail(`"${field}" contains unknown source id ${JSON.stringify(id)}.`);
    }
  }
  return v as GalaxyCatalogId[];
}

/**
 * importParams — the V3 load-side inverse of `exportParams`. Validation is
 * total: every field is checked before anything is trusted, so a malformed
 * or hand-edited file surfaces a readable Error (the caller turns it into a
 * status line) instead of a partially-built preset reaching the store.
 * A workbench trace sidecar is accepted too: it is rewritten into a params file's
 * shape first, so it meets exactly the same checks.
 */
export function importParams(json: string): ImportedParams {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    fail('Not valid JSON.');
  }
  let root = asRecord(raw, 'Not a params file: expected a JSON object.');
  const fromSidecar = root.format === TRACE_SIDECAR_FORMAT;
  if (fromSidecar) root = traceSidecarToParamsFile(root);
  if (root.format !== MCPM_PARAMS_FORMAT) {
    fail(`Not a params file: format "${String(root.format)}", expected "${MCPM_PARAMS_FORMAT}".`);
  }
  if (root.version !== MCPM_PARAMS_VERSION) {
    fail(
      `Unsupported version ${String(root.version)}; this workbench reads version ${MCPM_PARAMS_VERSION}.`,
    );
  }

  const p = asRecord(root.params, '"params" must be an object.');
  const params = {} as Record<keyof McpmParams, number>;
  for (const key of MCPM_PARAM_KEYS) params[key] = num(p, key);

  const agentCount = num(root, 'agentCount');
  const initMode = root.initMode;
  // A sidecar written before init_mode existed leaves the current mode alone.
  const initModeAbsent = fromSidecar && initMode === undefined;
  if (!initModeAbsent && initMode !== 'aroundData' && initMode !== 'uniform') {
    fail('"initMode" must be "aroundData" or "uniform".');
  }

  // Only a sidecar carries the seed.
  const seed = fromSidecar ? num(root, 'seed') : undefined;
  const tier = fromSidecar ? optionalTier(root, 'tier') : undefined;

  const sources = optionalSourceList(root, 'sources');

  const g = asRecord(root.gridBox, '"gridBox" must be an object.');
  const centerMpc = vec3(g, 'centerMpc');
  const sizeMpc = vec3(g, 'sizeMpc');
  const dims = vec3(g, 'dims');
  const voxelSizeMpc = num(g, 'voxelSizeMpc');
  const rotation = vec4(g, 'rotation');
  if (dims.some((d) => d <= 0)) fail('"gridBox.dims" must be positive on every axis.');
  // encodeStep.ts's decay-pass dispatch computes box.dims[i] / DECAY_WG_EDGE with no
  // bounds tail — a dims value that isn't an exact multiple silently truncates the
  // dispatch (the trailing voxels never decay-clear), so this must fail HERE rather
  // than reach the sim. autoFitGridBox's own ceil8() is what guarantees this for every
  // box it constructs; a hand-edited preset has no such guarantee.
  if (dims.some((d) => !Number.isInteger(d) || d % DECAY_WG_EDGE !== 0)) {
    fail(`"gridBox.dims" must be positive integer multiples of ${DECAY_WG_EDGE}.`);
  }

  const impliedVoxelSizes: Vec3 = [
    sizeMpc[0] / dims[0],
    sizeMpc[1] / dims[1],
    sizeMpc[2] / dims[2],
  ];
  const allVoxelSizes = [...impliedVoxelSizes, voxelSizeMpc];
  const mean = allVoxelSizes.reduce((a, b) => a + b, 0) / allVoxelSizes.length;
  const spread = (Math.max(...allVoxelSizes) - Math.min(...allVoxelSizes)) / mean;
  if (spread > VOXEL_SPREAD_LIMIT) {
    fail(
      `The grid box's voxels are not cubic: their sizes spread ${(spread * 100).toFixed(2)}%, ` +
        `over the ${(VOXEL_SPREAD_LIMIT * 100).toFixed(1)}% limit.`,
    );
  }

  return {
    params: params as McpmParams,
    agentCount,
    ...(initMode !== undefined ? { initMode } : {}),
    ...(seed !== undefined ? { seed } : {}),
    ...(tier !== undefined ? { tier } : {}),
    gridBox: { centerMpc, sizeMpc, dims, voxelSizeMpc, rotation },
    ...(sources !== undefined ? { sources } : {}),
  };
}
