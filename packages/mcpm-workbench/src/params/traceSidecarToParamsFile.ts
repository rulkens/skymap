import type { TraceSidecarFile } from '../../../shared/src/@types/data/volume/TraceSidecarFile';
import type { WorkbenchTraceProvenance } from '../../@types/export/WorkbenchTraceProvenance';
import { MCPM_PARAMS_FORMAT } from './mcpmParamsFormat.constant';
import { MCPM_PARAMS_VERSION } from './mcpmParamsVersion.constant';

// Messages are shown to the user as is, like importParams'.
function fail(message: string): never {
  throw new Error(message);
}

function field(obj: Record<string, unknown>, name: string, where: string): unknown {
  if (obj[name] === undefined) fail(`The trace sidecar has no "${where}${name}".`);
  return obj[name];
}

/**
 * traceSidecarToParamsFile — rewrites a workbench trace sidecar into the raw JSON
 * object a params file holds, so `importParams` validates and returns it through its
 * one path. The sidecar's `origin_mpc` is the corner of the UN-rotated box, and the
 * rotation pivots about the centre (README, "rotation semantics"): centre = origin +
 * size / 2, with size per axis = dims * voxel. Voxel sizes are passed through
 * unchecked: importParams' cubic-voxel check sees a non-cubic triple as a spread.
 */
export function traceSidecarToParamsFile(root: Record<string, unknown>): Record<string, unknown> {
  const provenance = root.provenance;
  if (typeof provenance !== 'object' || provenance === null) {
    fail('The trace sidecar has no "provenance" object.');
  }
  const prov = provenance as Record<string, unknown>;
  if (prov.producer !== 'mcpm-workbench') {
    fail(
      `Not a workbench trace: its producer is ${JSON.stringify(prov.producer)}, so it carries no run parameters.`,
    );
  }
  const dims = field(root, 'dims', '') as number[];
  const origin = field(root, 'origin_mpc', '') as number[];
  const voxel = field(root, 'voxel_size_mpc', '') as number[];
  const sizeMpc = dims.map((d, i) => d * voxel[i]!);
  // The producer check above is what makes these reads safe; absent keys still come out undefined.
  const typed = prov as Partial<WorkbenchTraceProvenance>;
  const catalog = typed.catalog;
  const file = root as Partial<TraceSidecarFile>;

  return {
    format: MCPM_PARAMS_FORMAT,
    version: MCPM_PARAMS_VERSION,
    params: field(prov, 'params', 'provenance.'),
    agentCount: field(prov, 'n_agents', 'provenance.'),
    initMode: typed.init_mode,
    seed: typed.seed,
    sources: catalog?.sources,
    tier: catalog?.tier,
    gridBox: {
      centerMpc: origin.map((o, i) => o + sizeMpc[i]! / 2),
      sizeMpc,
      dims,
      voxelSizeMpc: voxel[0],
      rotation: file.rotation,
    },
  };
}
