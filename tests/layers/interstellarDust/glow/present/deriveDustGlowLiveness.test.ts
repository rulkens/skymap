/** deriveDustGlowLiveness — the gate both glow passes share must imply the `dust-glow` row's
 *  `allocateWhen` (the switch and a committed pyramid), or a pass reads a released row. */

import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { InterstellarDustRuntime } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import { deriveDustGlowLiveness } from '../../../../../src/layers/interstellarDust/glow/present/deriveDustGlowLiveness';
import { initialState } from '../../../../../src/layers/interstellarDust/state/interstellarDust/initialState';

function runtimeWith(committed: { value: object } | null) {
  return {
    volume: { committed: () => committed },
    jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
    glow: { bind: vi.fn(), renderer: { hasActiveFields: () => true } },
  } as unknown as InterstellarDustRuntime & { glow: { bind: ReturnType<typeof vi.fn> } };
}

const stateWith = (showGlow: boolean) =>
  ({ settings: { interstellarDust: { ...initialState, showGlow } } }) as unknown as PassState;
const ctx = {} as FrameView;

describe('deriveDustGlowLiveness', () => {
  it('is null with the glow off or no pyramid committed, and binds nothing', () => {
    const off = runtimeWith({ value: {} });
    const empty = runtimeWith(null);
    expect(deriveDustGlowLiveness(off, stateWith(false), ctx, 1)).toBeNull();
    expect(deriveDustGlowLiveness(empty, stateWith(true), ctx, 1)).toBeNull();
    expect(off.glow.bind).not.toHaveBeenCalled();
  });

  it('binds the committed pyramid and hands the Layer fade as the opacity', () => {
    const volume = {};
    const runtime = runtimeWith({ value: volume });
    const live = deriveDustGlowLiveness(runtime, stateWith(true), ctx, 0.4);
    expect(runtime.glow.bind).toHaveBeenCalledWith(volume);
    expect(live?.fadeOpacityOf('edenhofer-dust')).toBe(0.4);
  });

  // A restored scene keeps raw values: a negative densityScale would invert the march's alpha.
  it('clamps the glow at the read edge, as every cosmic-web field is', () => {
    const glow = { ...initialState.glow, densityScale: -2, exposure: Number.NaN };
    const state = {
      settings: { interstellarDust: { ...initialState, showGlow: true, glow } },
    } as unknown as PassState;
    const live = deriveDustGlowLiveness(runtimeWith({ value: {} }), state, ctx, 1);
    expect(live?.settingsOf('edenhofer-dust').densityScale).toBe(0);
    expect(live?.settingsOf('edenhofer-dust').exposure).toBe(1);
  });
});
