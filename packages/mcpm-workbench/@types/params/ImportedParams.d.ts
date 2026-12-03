import type { AgentInitMode } from '../sim/AgentInitMode';
import type { GridBox } from '../grid/GridBox';
import type { McpmParams } from '../sim/McpmParams';
import type { GalaxyCatalogId } from '../../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';

export type ImportedParams = {
  readonly params: McpmParams;
  readonly agentCount: number;
  /** Undefined => leave the current init mode: a trace sidecar from before it was recorded. */
  readonly initMode?: AgentInitMode;
  /** Only a trace sidecar carries the run's seed; a params file leaves it alone. */
  readonly seed?: number;
  readonly gridBox: GridBox;
  /** Undefined ⇒ leave the current catalog selection untouched — every preset
   * saved before this field existed (and any preset that simply omits it) must
   * still import cleanly. */
  readonly sources?: readonly GalaxyCatalogId[];
};
