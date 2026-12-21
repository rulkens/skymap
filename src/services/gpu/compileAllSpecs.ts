import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import type { Renderer } from '../../@types/rendering/Renderer';

/** Resolves once every spec of `renderer` has compiled. For hosts with no frame executor to gate on `ready` (the galaxy tool, tests); the app asks `ready` each frame instead. */
export async function compileAllSpecs(renderer: Renderer): Promise<void> {
  await Promise.all(
    Object.values(renderer.pipelines).flatMap((spec) =>
      spec === undefined ? [] : [compilePipeline(renderer.device, spec).promise],
    ),
  );
}
