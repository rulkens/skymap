import type { Tier } from '../../../shared/src/@types/data/Tier';
import type { AgentInitMode } from '../sim/AgentInitMode';
import type { McpmParams } from '../sim/McpmParams';

/** WorkbenchTraceProvenance — the `provenance` block `emitTraceSidecar` writes. */
export type WorkbenchTraceProvenance = {
  readonly producer: 'mcpm-workbench';
  /** Local time with a numeric UTC offset, "+0200". */
  readonly produced_at: string;
  readonly catalog: {
    readonly sources: readonly string[];
    readonly tier: Tier;
    readonly n_points: number;
    readonly nan_mass_filled: number;
    readonly user_file?: {
      readonly name: string;
      readonly n_points: number;
      readonly format: string;
      readonly weight_kind: string;
      readonly weight_scale?: number;
      readonly h0_km_s_mpc?: number;
      readonly omega_m?: number;
      readonly distance_kind?: string;
    };
  };
  readonly params: McpmParams;
  readonly n_agents: number;
  readonly steps: number;
  readonly seed: number;
  readonly init_mode: AgentInitMode;
};
