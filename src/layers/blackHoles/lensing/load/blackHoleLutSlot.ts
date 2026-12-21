import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { BlackHoleLensingRenderer } from '../@types/BlackHoleLensingRenderer';
import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { runTask } from '../../../../services/taskPool/runTask';
import { LUT_SAMPLE_COUNT } from '../data/blackHoleLensingLut.constants';
import { uploadBlackHoleLensingLut } from '../render/jobs/uploadBlackHoleLensingLut';

/** The Schwarzschild deflection LUT, built in a worker; the lens pass waits for its commit. */
export function createBlackHoleLutSlot(
  lens: BlackHoleLensingRenderer,
): AssetSlot<Float32Array, void> {
  return createAssetSlot({
    name: 'black-hole-lut',
    fetch: () => runTask('deflectionLut', LUT_SAMPLE_COUNT),
    commit: (texels) => uploadBlackHoleLensingLut(lens, texels),
  });
}
