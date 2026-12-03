import type { AgentInitMode } from '../sim/AgentInitMode';
import type { GridBox } from '../grid/GridBox';
import type { Tier } from '../../../shared/src/@types/data/Tier';
import type { McpmParams } from '../sim/McpmParams';
import type { GalaxyCatalogId } from '../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';

export type ImportedParams = {
  readonly params: McpmParams;
  readonly agentCount: number;
  /** Undefined => leave the current init mode: a trace sidecar from before it was recorded. */
  readonly initMode?: AgentInitMode;
  /** Only a trace sidecar carries the run's seed; a params file leaves it alone. */
  readonly seed?: number;
  /** Only a trace sidecar carries the run's catalog tier; undefined leaves it alone. */
  readonly tier?: Tier;
  readonly gridBox: GridBox;
  /** Undefined ⇒ leave the current catalog selection untouched — every preset
   * saved before this field existed (and any preset that simply omits it) must
   * still import cleanly. */
  readonly sources?: readonly GalaxyCatalogId[];
};
