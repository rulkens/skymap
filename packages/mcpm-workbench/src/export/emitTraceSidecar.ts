import type { AgentWeights } from '../../@types/catalog/AgentWeights';
import type { CatalogPoints } from '../../@types/catalog/CatalogPoints';
import type { GridBox } from '../../@types/grid/GridBox';
import type { AgentInitMode } from '../../@types/sim/AgentInitMode';
import type { McpmParams } from '../../@types/sim/McpmParams';
import type { UserFileProvenance } from '../../@types/catalog/UserFileProvenance';
import type { Tier } from '../../../shared/src/@types/data/Tier';
import type { TraceSidecarFile } from '../../../shared/src/@types/data/volume/TraceSidecarFile';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { WorkbenchTraceProvenance } from '../../@types/export/WorkbenchTraceProvenance';
import { APP_SOURCE_REGISTRY } from '../../../../src/compositions/appSources';
import { boxHalfExtentMpc } from '../grid/box/boxHalfExtentMpc';
import { buildParamsPayload } from '../params/buildParamsPayload';

// Local time with a numeric (no-colon) UTC offset — "+0200". parsePolyphyTraceSidecar
// stores provenance untyped, so this exact format is this exporter's convention.
function formatProducedAt(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const offsetH = pad(Math.floor(Math.abs(offsetMin) / 60));
  const offsetM = pad(Math.abs(offsetMin) % 60);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${offsetH}${offsetM}`
  );
}

/**
 * emitTraceSidecar — the `polyphy-trace` v1 JSON `parsePolyphyTraceSidecar`/
 * `buildRhizomeVolume` expect next to the `.npy`, same basename.
 * `voxel_size_mpc` repeats `box.voxelSizeMpc` three times: GridBox's voxels
 * are cubic by construction (autoFitGridBox), so the importer's 0.5% spread
 * assert passes with zero margin consumed, not just under the line.
 * `voxel_order` is always `'c-order'`: this sidecar only ever accompanies
 * `exportNpy.ts`'s output, which unconditionally runs `xFastestToCOrder`.
 */
export function emitTraceSidecar(input: {
  readonly box: GridBox;
  readonly points: CatalogPoints;
  readonly weights: AgentWeights;
  readonly tier: Tier;
  readonly params: McpmParams;
  readonly agentCount: number;
  readonly steps: number;
  readonly seed: number;
  readonly initMode: AgentInitMode;
  readonly producedAt: Date;
  /** The loaded file the trace was built from; null otherwise. */
  readonly userFile: UserFileProvenance | null;
}): string {
  const {
    box,
    points,
    weights,
    tier,
    params,
    agentCount,
    steps,
    seed,
    initMode,
    producedAt,
    userFile,
  } = input;
  // `frame` below stays 'equatorial-cartesian' with a file loaded: the importer
  // checks it against a closed list, and for an x, y, z file it is the user's claim.
  const userFileBlock = userFile && {
    name: userFile.fileName,
    n_points: userFile.nPoints,
    format: userFile.settings.format.kind,
    weight_kind: userFile.settings.weight.kind,
    ...(userFile.settings.weight.kind === 'linear' && {
      weight_scale: userFile.settings.weight.scale,
    }),
    ...(userFile.settings.format.kind === 'raDecRedshift' && {
      h0_km_s_mpc: userFile.settings.format.h0KmSMpc,
      omega_m: userFile.settings.format.omegaM,
      // redshiftToDistanceMpc's kind: line-of-sight comoving, not luminosity or angular-diameter.
      distance_kind: 'comoving',
    }),
  };
  const half = boxHalfExtentMpc(box.sizeMpc);
  const originMpc: Vec3 = [
    box.centerMpc[0] - half[0],
    box.centerMpc[1] - half[1],
    box.centerMpc[2] - half[2],
  ];

  const sidecar: TraceSidecarFile<WorkbenchTraceProvenance> = {
    format: 'polyphy-trace',
    version: 1,
    dims: box.dims,
    origin_mpc: originMpc,
    voxel_size_mpc: [box.voxelSizeMpc, box.voxelSizeMpc, box.voxelSizeMpc],
    // Honest metadata, not an instruction the importer acts on —
    // buildRhizomeVolume/the comparator keep treating the cube as the flat grid-space
    // array it is; a downstream consumer that cares reads this and applies it itself,
    // pivoting about the box CENTER, not origin_mpc (worldToBoxLocal.ts: it subtracts
    // centerMpc, rotates, THEN adds half-extent — origin_mpc is the un-rotated corner).
    rotation: box.rotation,
    voxel_order: 'c-order',
    frame: 'equatorial-cartesian',
    value_units: 'mcpm-trace-density',
    provenance: {
      producer: 'mcpm-workbench',
      produced_at: formatProducedAt(producedAt),
      catalog: {
        sources: points.sources.map((s) => APP_SOURCE_REGISTRY[s].id),
        tier,
        n_points: points.count,
        nan_mass_filled: weights.nanCount,
        ...(userFileBlock && { user_file: userFileBlock }),
      },
      // The params preset carries the SAME object, via the same buildParamsPayload.
      params: buildParamsPayload(params),
      n_agents: agentCount,
      steps,
      seed,
      init_mode: initMode,
    },
  };

  return JSON.stringify(sidecar, null, 2);
}
