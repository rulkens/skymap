import type { Slice } from '@reduxjs/toolkit';

import type { Layer } from '../../../@types/engine/layer/Layer';
import type { LayerCoreDeps } from '../../../@types/engine/layer/LayerCoreDeps';
import type { LayerInstance } from '../../../@types/engine/layer/LayerInstance';
import type { SourceEntry } from '../../../@types/data/SourceEntry';

/**
 * Bind one Layer to its own `Runtime`, once — the only place `create` runs.
 * Every contribution hook is called here, so core's composers only ever touch
 * the returned lists and closures, never the Layer object again.
 */
export async function instantiateLayer<
  Runtime,
  Settings extends readonly Slice[],
  Sources extends readonly SourceEntry[],
  Facts,
>(
  layer: Layer<string, Runtime, Settings, Sources, Facts>,
  deps: LayerCoreDeps<Facts>,
): Promise<LayerInstance> {
  const runtime = await layer.create(deps);
  const guides = layer.guides?.(runtime);
  return {
    name: layer.name,
    passes: layer.passes(runtime),
    computes: layer.computes?.(runtime) ?? [],
    planners: layer.planners?.(runtime) ?? [],
    assets: layer.assets?.(runtime) ?? [],
    screenLabels: guides?.screenLabels ?? [],
    worldLabels: guides?.worldLabels ?? [],
    orbitTrails: guides?.orbitTrails ? [guides.orbitTrails] : [],
    sampledTrails: guides?.sampledTrails ? [guides.sampledTrails] : [],
    selection: layer.selection?.rows(runtime) ?? [],
    search: layer.search?.(runtime),
    sourceCounts: layer.sourceCounts?.(runtime),
    terrain: layer.terrain?.(runtime),
    destroy: () => layer.destroy(runtime),
  };
}
