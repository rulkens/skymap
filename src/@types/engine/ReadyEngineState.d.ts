/**
 * The `EngineState` shape after `isEngineReady` returns `true`: the GPU
 * handles that predicate proves non-null. Built via TypeScript intersection
 * so the canonical `EngineState` declaration stays untouched. See
 * `services/engine/helpers/engineReady.ts` for which handles this narrows
 * and why the galaxy/textured-disk ones are not among them.
 */

import type { EngineState } from './state/EngineState';
import type { CompositorRenderer } from '../rendering/CompositorRenderer';
import type { RenderTargets } from '../rendering/RenderTargets';

export type ReadyEngineState = EngineState & {
  gpu: EngineState['gpu'] & {
    compositorTonemap: CompositorRenderer;
    compositorFilm: CompositorRenderer;
    compositorOver: CompositorRenderer;
    compositorCopy: CompositorRenderer;
    renderTargets: RenderTargets;
  };
};
