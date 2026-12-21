/** The extinction march and its row run only in the extinction view: elsewhere the row is never
 *  written, so the star consumers bind the 1×1 placeholder and nothing dims. */

import { describe, expect, it } from 'vitest';

import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { InterstellarDustRuntime } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import type { InterstellarDustView } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustView';
import { interstellarDustExtinctionPass } from '../../../../../src/layers/interstellarDust/extinction/passes/interstellarDustExtinctionPass';
import { interstellarDustLayer } from '../../../../../src/layers/interstellarDust/layer';
import { initialState } from '../../../../../src/layers/interstellarDust/state/interstellarDust/initialState';
import { EDENHOFER_DUST_ENTRY } from '../../../../../src/layers/interstellarDust/sources/edenhofer-dust';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget.constants';

const runtime = {
  volume: { committed: () => ({ value: {}, loadedAtMs: 1 }) },
  jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
} as unknown as InterstellarDustRuntime;

const settingsIn = (view: InterstellarDustView) => ({
  interstellarDust: { ...initialState, enabled: true, view },
});

const extinctionRow = interstellarDustLayer.targets!.find((t) => t.id === EXTINCTION_TARGET_ID)!;

describe('the extinction march and its row', () => {
  it.each([
    ['extinction', true],
    ['glow', false],
    ['density', false],
  ] as const)('in the %s view, march and row: %s', (view, on) => {
    const state = { settings: settingsIn(view) } as unknown as PassState;
    const pass = interstellarDustExtinctionPass(runtime);
    expect(pass.enabled(state, {} as FrameView, {} as SlabView, 1)).toBe(on);

    const engine = {
      settings: settingsIn(view),
      slotsByKey: new Map([[EDENHOFER_DUST_ENTRY.id, { committed: () => ({}) }]]),
    } as unknown as EngineState;
    expect(extinctionRow.allocateWhen!(engine, true)).toBe(on);
  });
});
