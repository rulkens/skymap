/**
 * flowFieldFetcher: `Fetcher<ScalarCube, void>` for the prebuilt `flowfield.scfd` (R2, or
 * `public/data/` in local dev). The payload is `void`: there is one CF4++ cube, not tier-gated.
 * On 404 the slot's error path leaves the layer unloaded and the toggle has nothing to commit.
 */

import type { Fetcher } from '../../../../../packages/shared/src/@types/loading/Fetcher';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import {
  decodeScalarField,
  SCALAR_FIELD_DATA_PREFIX,
} from '../../../../../packages/shared/src/data/volume/scalarFieldFormat';
import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';

export const flowFieldFetcher: Fetcher<ScalarCube, void> = async (_req, signal, onProgress) => {
  const buf = await fetchWithProgress(
    dataUrl(`${SCALAR_FIELD_DATA_PREFIX}/flowfield.scfd`),
    signal,
    onProgress,
  );
  return decodeScalarField(buf);
};
