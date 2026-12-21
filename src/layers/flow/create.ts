/**
 * create — the flow family's construction in dependency order: the renderer,
 * then the slot that commits into it. No fade is driven here: the asset row's
 * `gates` lets core fade the field in on the slot's commit.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { FlowRuntime } from './@types/FlowRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createFlowFieldRenderer } from './streamlines/render/flowFieldRenderer';
import { createFlowSim } from './streamlines/utils/createFlowSim';
import { createFlowFieldSlot } from './streamlines/load/flowFieldSlot';

export async function create(deps: LayerCoreDeps): Promise<FlowRuntime> {
  const renderer = createFlowFieldRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT });
  const sim = createFlowSim();
  return { renderer, sim, slot: createFlowFieldSlot(renderer, sim) };
}
