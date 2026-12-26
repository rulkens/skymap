import type { Resourced } from '../../../../@types/rendering/Resourced';
import { releaseKeyed } from '../../../../services/gpu/resources/releaseKeyed';
import type { BandBakeDef } from '../@types/BandBakeDef';

/** Frees everything `createBandBakeRun` made. */
export function releaseBandBakeScratch({ resources }: Resourced<BandBakeDef>): void {
  releaseKeyed(resources.work);
  releaseKeyed(resources.levels);
  releaseKeyed(resources.jumps);
  releaseKeyed(resources.floods);
  releaseKeyed(resources.stages);
}
