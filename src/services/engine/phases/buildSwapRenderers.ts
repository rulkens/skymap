/**
 * buildSwapRenderers — builds, concurrently, a fresh handle for every
 * `GPU_HANDLE_ROWS` row flagged `rebuildOnSwapFormat` (their pipelines bake the
 * swap-chain colour-target format; see
 * docs/superpowers/plans/2026-07-30-hdr-display-toggle.md). Build only: it
 * neither destroys nor writes `state.gpu`, so the old set keeps drawing until
 * `applySwapFormat` swaps the returned set in.
 */

import { GPU_HANDLE_ROWS } from '../gpuHandles/gpuHandleRegistry';

import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { GpuHandleRow } from '../../../@types/engine/handles/GpuHandleRow';
import type { GpuHandleConstructDeps } from '../../../@types/engine/handles/GpuHandleConstructDeps';
import type { SwapRendererSet } from '../../../@types/engine/handles/SwapRendererSet';

export async function buildSwapRenderers(
  state: EngineState,
  format: GPUTextureFormat,
): Promise<SwapRendererSet> {
  const uiCtx = state.gpu.uiCtx!;
  const fontAtlases = state.gpu.fontAtlases!;

  // fadeBgl/sourceBgl/focusBgl/envBrdfLut: none of the flagged rows read them;
  // getters keep that true instead of widening this call's state requirement.
  const deps: GpuHandleConstructDeps = {
    ctx: { ...uiCtx, format },
    get fadeBgl() {
      return state.gpu.fadeBgl!;
    },
    get sourceBgl() {
      return state.gpu.sourceBgl!;
    },
    get focusBgl() {
      return state.gpu.focusBgl!;
    },
    fontAtlases,
    get envBrdfLut() {
      return state.gpu.envBrdfLut!;
    },
  };

  // `=== true`, not truthiness: the flag is absent (not `false`) on unflagged
  // rows, so the value test doubles as the presence check.
  const rows = GPU_HANDLE_ROWS.filter((row: GpuHandleRow) => row.rebuildOnSwapFormat === true);
  const handles = await Promise.all(rows.map((row) => row.construct(state, deps)));
  return new Map(rows.map((row, i) => [row.key, handles[i]!]));
}
