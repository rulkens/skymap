import { fake } from '../../../../helpers/fake';
/**
 * deriveCosmicWebDensityLiveness — the state reads behind live density work:
 * each field's opacity is the value core hands, scaled only by its own distance
 * bands. The clamp, band fold and `hasActiveVolumeFields` gate are the pure core's tests.
 */

import { describe, it, expect } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';

import { deriveCosmicWebDensityLiveness } from '../../../../../src/layers/cosmicWebDensity/densityCubes/present/deriveCosmicWebDensityLiveness';
import { INITIAL_SETTINGS } from '../../../../../src/state/settings/initialSettings';
import { STRONG_RECESSION } from '../../../../../src/data/strongRecession';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { CosmicWebDensityRuntime } from '../../../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import type { LoadState } from '../../../../../packages/shared/src/@types/loading/LoadState';

const runtimeWithMask = (kind: LoadState<unknown>['kind']) =>
  ({
    slots: {
      mcpm: { current: () => ({ texture: {} }), committed: () => ({ loadedAtMs: 0 }) },
      'mcpm-2mrs': { current: () => null, committed: () => null },
      'mcpm-workbench': { current: () => null, committed: () => null },
    },
    regionTextures: new Map(),
    jitterMaskSlot: { state: () => ({ kind }) },
  }) as unknown as CosmicWebDensityRuntime;
const RUNTIME = runtimeWithMask('ready');

const CTX = fake<FrameView>({
  snapshot: { isReady: true, nowMs: 0, focusBlend: 0, focusPickId: null },
  vp: new Float32Array(16) as unknown as Mat4,
  slabs: [],
  canvasSize: { width: 1280, height: 720 },
  // Inside every field's bands, so only the handed value moves the answer.
  drawCamPos: [0, 0, 1] as Readonly<[number, number, number]>,
});

const STATE = fake<PassState>({ settings: INITIAL_SETTINGS });

const fadeOf = (mcpm: number) => ({ mcpm, 'mcpm-2mrs': 0, 'mcpm-workbench': 0 });

describe('deriveCosmicWebDensityLiveness', () => {
  it('is null while every field is handed 0', () => {
    expect(deriveCosmicWebDensityLiveness(RUNTIME, STATE, CTX, fadeOf(0))).toBeNull();
  });

  it('is live while a field is handed a value above 0, and reads that value', () => {
    const live = deriveCosmicWebDensityLiveness(RUNTIME, STATE, CTX, fadeOf(0.5));
    expect(live).not.toBeNull();
    expect(live!.fadeOpacityOf('mcpm')).toBeGreaterThan(0);
    expect(live!.fadeOpacityOf('mcpm')).toBeLessThanOrEqual(0.5);
    expect(live!.fadeOpacityOf('mcpm-2mrs')).toBe(0);
  });

  // A cube marched before its jitter mask lands shows a visible step grid.
  it('is null while the jitter mask is still loading', () => {
    expect(
      deriveCosmicWebDensityLiveness(runtimeWithMask('loading'), STATE, CTX, fadeOf(1)),
    ).toBeNull();
  });

  it('is live once the loader gave up on the jitter mask: unjittered beats off', () => {
    expect(
      deriveCosmicWebDensityLiveness(runtimeWithMask('error'), STATE, CTX, fadeOf(1)),
    ).not.toBeNull();
  });

  it('each field recedes strongly at full focus', () => {
    const atFocus = { ...CTX, snapshot: { ...CTX.snapshot, focusBlend: 1 } } as FrameView;
    const atRest = deriveCosmicWebDensityLiveness(RUNTIME, STATE, CTX, fadeOf(1))!;
    const focused = deriveCosmicWebDensityLiveness(RUNTIME, STATE, atFocus, fadeOf(1))!;
    expect(focused.fadeOpacityOf('mcpm')).toBeCloseTo(
      atRest.fadeOpacityOf('mcpm') * STRONG_RECESSION,
    );
  });
});
