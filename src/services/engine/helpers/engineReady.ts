/**
 * engineReady — the canonical "has the engine bootstrapped?" predicate: the
 * GPU handles every frame body needs whatever the content is, `renderTargets`
 * and the compositor variants, all minted in `initGpu`. Per-content handles are excluded
 * on purpose and null-check at their own point of use. The `state is
 * ReadyEngineState` return narrows the caller, so no `!` downstream.
 */

import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { ReadyEngineState } from '../../../@types/engine/ReadyEngineState';

export function isEngineReady(state: EngineState): state is ReadyEngineState {
  const { gpu } = state;
  return (
    state.booted &&
    gpu.renderTargets !== null &&
    gpu.compositorTonemap !== null &&
    gpu.compositorFilm !== null &&
    gpu.compositorOver !== null &&
    gpu.compositorCopy !== null
  );
}
