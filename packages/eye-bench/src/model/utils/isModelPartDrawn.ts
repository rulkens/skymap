import type { ModelPartId } from '../../../@types/model/ModelPartId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import type { BenchScene } from '../../../@types/scene/BenchScene';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';
import { modelPartOf } from './modelPartOf';

/** Whether the shown scene draws `id`: its toggle and every one above it are on, up to the
 * scene's root, which does not gate (the cell scene has no Ganglion cell row). A part outside the
 * scene's subtree is not drawn. Children keep their own values while a parent is off. */
export function isModelPartDrawn(values: ParamValues, id: ModelPartId): boolean {
  const root = BENCH_SCENES[values.scene as BenchScene].modelRoot;
  let at: ModelPartId | undefined = id;
  while (at !== undefined && at !== root) {
    if (values[at] !== true) return false;
    at = modelPartOf(at).parent as ModelPartId | undefined;
  }
  return at === root;
}
