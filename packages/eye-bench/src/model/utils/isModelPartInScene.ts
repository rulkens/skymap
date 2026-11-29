import type { ModelPartId } from '../../../@types/model/ModelPartId';
import type { BenchScene } from '../../../@types/scene/BenchScene';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';
import { modelPartOf } from './modelPartOf';

/** Whether `scene` shows `id`'s row: every row where the scene has no root, else the rows under
 * its root (not the root itself). */
export function isModelPartInScene(id: ModelPartId, scene: BenchScene): boolean {
  const root = BENCH_SCENES[scene].modelRoot;
  if (root === undefined) return true;
  for (
    let at = modelPartOf(id).parent;
    at !== undefined;
    at = modelPartOf(at as ModelPartId).parent
  ) {
    if (at === root) return true;
  }
  return false;
}
