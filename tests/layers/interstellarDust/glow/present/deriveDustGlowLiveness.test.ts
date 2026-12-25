import { fake } from '../../../../helpers/fake';
/** deriveDustGlowLiveness — the gate both volume passes and the accumulation planner share: a
 *  volume view, a committed pyramid, and the look that view draws. */

import { describe, expect, it } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { InterstellarDustRuntime } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import type { InterstellarDustView } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustView';
import { deriveDustGlowLiveness } from '../../../../../src/layers/interstellarDust/glow/present/deriveDustGlowLiveness';
import { initialState } from '../../../../../src/layers/interstellarDust/state/interstellarDust/initialState';

function runtimeWith(committed: { value: object } | null) {
  return {
    volume: { committed: () => committed },
    jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
    regionTextures: new Map(),
  } as unknown as InterstellarDustRuntime;
}

const stateWith = (view: InterstellarDustView) =>
  fake<PassState>({ settings: { interstellarDust: { ...initialState, view } } });
const ctx = {} as FrameView;

describe('deriveDustGlowLiveness', () => {
  it('is null in the extinction view or with no pyramid committed', () => {
    expect(
      deriveDustGlowLiveness(runtimeWith({ value: {} }), stateWith('extinction'), ctx, 1),
    ).toBeNull();
    expect(deriveDustGlowLiveness(runtimeWith(null), stateWith('glow'), ctx, 1)).toBeNull();
  });

  it.each([
    ['glow', 'dust'],
    ['density', 'inferno'],
  ] as const)('the %s view draws through the %s palette', (view, paletteId) => {
    const live = deriveDustGlowLiveness(runtimeWith({ value: {} }), stateWith(view), ctx, 1);
    expect(live?.settingsOf('edenhofer-dust').paletteId).toBe(paletteId);
  });

  it('hands the Layer fade as the opacity', () => {
    const live = deriveDustGlowLiveness(runtimeWith({ value: {} }), stateWith('glow'), ctx, 0.4);
    expect(live?.fadeOpacityOf('edenhofer-dust')).toBe(0.4);
  });

  // A restored scene keeps raw values: a negative densityScale would invert the march's alpha.
  it('clamps the glow at the read edge, as every cosmic-web field is', () => {
    const glow = { ...initialState.glow, densityScale: -2, exposure: Number.NaN };
    const state = fake<PassState>({
      settings: { interstellarDust: { ...initialState, view: 'glow', glow } },
    });
    const live = deriveDustGlowLiveness(runtimeWith({ value: {} }), state, ctx, 1);
    expect(live?.settingsOf('edenhofer-dust').densityScale).toBe(0);
    expect(live?.settingsOf('edenhofer-dust').exposure).toBe(1);
  });
});
