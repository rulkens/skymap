import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { ClaimTimestampWrites } from '../../../../../@types/gpu/timing/ClaimTimestampWrites';
import { NODE_FADE_MAX_DT_MS, NODE_FADE_MS } from '../../../../../data/octree/octreeNodeFade';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import type { StarSurveyLedger } from '../../../survey/@types/StarSurveyLedger';
import type { StarCutInputs } from '../../@types/StarCutInputs';
import { dispatchStarCut } from '../dispatch/dispatchStarCut';
import { starCutSources } from '../../utils/starCutSources';
import { writeStarCutUniforms } from '../../utils/writeStarCutUniforms';

/**
 * One compute pass: every source in `inputs` gets this frame's cut, or with `recut` false only
 * its uniforms, so the last cut's lists draw about this frame's eye.
 */
export const encodeStarCut: EncodeFn<
  StarCatalogDef,
  [
    surveys: StarSurveyLedger,
    inputs: StarCutInputs,
    recut: boolean,
    claimTimestampWrites: ClaimTimestampWrites,
  ]
> = (encoder, star, surveys, inputs, recut, claimTimestampWrites) => {
  const present = starCutSources(star, surveys, inputs);
  if (present.length === 0) return;
  const pass = encoder.beginComputePass({ label: 'star-cut', ...claimTimestampWrites() });
  for (const { row, entry, gpu } of present) {
    const { lastMs, skipped } = entry.live;
    // A source's first cut always runs: it has no lists to keep.
    const cuts = recut || lastMs === null;
    const dtMs =
      lastMs === null || inputs.nowMs < lastMs
        ? Infinity
        : Math.min(inputs.nowMs - lastMs, NODE_FADE_MAX_DT_MS * (skipped ? 2 : 1));
    writeStarCutUniforms(
      star.device,
      entry,
      gpu,
      inputs,
      row,
      Math.min(1, dtMs / NODE_FADE_MS),
      inputs.cut.planes,
    );
    entry.live.skipped = !cuts;
    if (!cuts) continue;
    entry.live.lastMs = inputs.nowMs;
    dispatchStarCut(pass, star, entry, gpu, gpu);
  }
  pass.end();
};
