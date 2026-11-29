import type { AffineRows } from './AffineRows';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { CellPart } from './CellPart';

/** One baked cell file the bench draws (`CELL_ASSETS`): local only, fetched the first time a view
 * shows it, and a quiet note naming its bake script when the checkout lacks it. */
export type CellAsset = {
  /** Logical data path; no manifest names it, so `dataUrl` passes it through. */
  readonly path: string;
  readonly parts: readonly CellPart[];
  /** Its µm frame into the frame it is drawn and lit in; null where the two are one. */
  readonly placement: AffineRows | null;
  /** In the eye, the path the retina's window opens round (`chainTissueWindow`), the file's µm;
   * absent for a file drawn on its own. */
  readonly windowPathUm?: readonly Readonly<Vec3>[];
  /** Its bake's JSON sidecar, whose `synapses` lists the dataset's annotated contacts (pre and post
   * points, the file's µm); absent where the bake writes none. */
  readonly synapsesPath?: string;
  /** The script that bakes it, repo-relative, for the missing-data note. */
  readonly bakeScript: string;
};
