import { fake } from '../../../../helpers/fake';
/**
 * asteroidsPass's gate: outside 1900–2100 the dots draw nothing (no stale positions from elements
 * decades off their epoch), and nothing draws before the catalog's rows are on the GPU.
 */
import { describe, expect, it } from 'vitest';
import { asteroidsPass } from '../../../../../src/layers/asteroids/points/passes/asteroidsPass';
import { ASTEROID_WINDOW } from '../../../../../src/layers/asteroids/kepler/data/asteroidWindow';
import type { AsteroidsRuntime } from '../../../../../src/layers/asteroids/@types/AsteroidsRuntime';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

const ALL_ON = { nearEarth: 1, mainBelt: 1, hilda: 1, jupiterTrojan: 1 };
const MID_WINDOW = (ASTEROID_WINDOW.startJd + ASTEROID_WINDOW.endJd) / 2;

const SLOT_NAMES = ['elementsA', 'elementsB', 'extra', 'visible', 'visibleTags', 'draws'];
/** Uploaded rows are resizable buffers with a buffer in `current`; before an upload each is empty. */
const slots = (rows: object | null) =>
  Object.fromEntries(SLOT_NAMES.map((name) => [name, { current: rows === null ? null : {} }]));

function enabledAt(simDays: number, rows: object | null = {}) {
  const pass = asteroidsPass(
    fake<AsteroidsRuntime>({
      solver: {
        device: { createBindGroup: () => ({}), createBindGroupLayout: () => ({}) },
        resources: { uniforms: {}, ...slots(rows) },
      },
      slot: { current: () => (rows === null ? null : { catalog: { count: 1, epochJd: 0 } }) },
    }),
  );
  const ctx = { snapshot: { simDays } } as FrameView;
  return pass.enabled({
    state: {} as PassState,
    ctx,
    view: {} as SlabView,
    fade: ALL_ON,
    sampledDepth: null,
  });
}

describe('asteroidsPass', () => {
  it('the pass is disabled outside the window', () => {
    expect(enabledAt(MID_WINDOW)).toBe(true);
    expect(enabledAt(ASTEROID_WINDOW.startJd - 1)).toBe(false);
    expect(enabledAt(ASTEROID_WINDOW.endJd + 1)).toBe(false);
  });

  it('draws nothing until the solver has rows', () => {
    expect(enabledAt(MID_WINDOW, null)).toBe(false);
  });
});
