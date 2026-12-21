/**
 * pickFrameContext — unit tests for the pick-time camera as a value.
 *
 * `pickFrameContext` re-derives a `FrameView` from the last RENDERED pose
 * (`state.cameraRuntime.register.pose`) and the live projection. It returns
 * `null` before the engine is ready.
 *
 * The fixture is the bootstrap-gate handles that `frameContext.test.ts` builds
 * (`cam`, `gpu.*`) plus a `cameraRuntime` carrying the last pose and projection.
 */

import { describe, it, expect } from 'vitest';

import { pickFrameContext } from '../../../../src/services/engine/helpers/pickFrameContext';
import { canvasViewOf } from '../../../helpers/frame/canvasViewOf';
import { assembleOrbitCamera } from '../../../../src/services/engine/camera/assembleOrbitCamera';
import { pivotSurfaceRangeMpc } from '../../../../src/services/engine/camera/framing/pivotSurfaceRangeMpc';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { ORIENTATION_FRAMES } from '../../../../src/data/orientation/orientationFrames';
import { CONST_J2000 } from '../../../../src/data/time/constJ2000';
import { absoluteArm } from '../../../../src/utils/camera/arms/absoluteArm';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { CameraPose } from '../../../../src/@types/camera/pose/CameraPose';
import type { CameraProjection } from '../../../../src/@types/camera/projection/CameraProjection';
import type { FocusUniformsValue } from '../../../../src/@types/rendering/FocusUniformsValue';
import { ZERO_FOCUS } from '../../../../src/services/engine/subsystems/recedingFocusSubsystem';
import { datumOnlyTerrainHeight } from '../../../../src/utils/camera/terrain/datumOnlyTerrainHeight';
import { symmetricFrustum } from '../../../../src/utils/camera/frustum/symmetricFrustum';
import type { FocusFrame } from '../../../../src/@types/engine/subsystems/FocusFrame';

const LAST_POSE: CameraPose = { target: [1, 2, 3], yaw: 0.5, pitch: 0.1, distance: 50 };
const PROJECTION: CameraProjection = { fovYRad: 1.2, aspect: 16 / 9, near: 0.1, far: 10000 };
// A distinct non-J2000 instant so the pick's epoch is observable on
// `ctx.snapshot.simDays` and separable from the J2000 seed a construction-time
// derive would poison with.
const LAST_SIM_DAYS = 2460000.0;

function makeState(
  overrides: {
    booted?: boolean;
    galaxyPointRenderer?: unknown;
    renderTargets?: unknown;
    galaxyPickRenderer?: unknown;
    lastFocus?: FocusFrame;
    selectionKindRows?: unknown[];
    compositor?: unknown;
    texturedDisks?: unknown;
    viewRig?: EngineState['viewRig'];
  } = {},
): EngineState {
  const galaxyPointRenderer =
    overrides.galaxyPointRenderer === undefined ? ({} as unknown) : overrides.galaxyPointRenderer;
  const renderTargets =
    overrides.renderTargets === undefined ? ({} as unknown) : overrides.renderTargets;
  const galaxyPickRenderer =
    overrides.galaxyPickRenderer === undefined ? ({} as unknown) : overrides.galaxyPickRenderer;
  const compositor = overrides.compositor === undefined ? ({} as unknown) : overrides.compositor;
  const texturedDisks =
    overrides.texturedDisks === undefined ? ({} as unknown) : overrides.texturedDisks;

  return {
    booted: overrides.booted ?? true,
    viewRig: overrides.viewRig ?? 'mono',
    gpu: {
      galaxyPointRenderer,
      renderTargets,
      galaxyPickRenderer,
      compositorTonemap: compositor,
      compositorFilm: compositor,
      compositorOver: compositor,
      compositorCopy: compositor,
    },
    subsystems: {
      texturedDisks,
      recedingFocus: {
        lastFocus: () => overrides.lastFocus ?? { uniforms: ZERO_FOCUS, blend: 0, ref: null },
      },
    },
    settings: {
      orientation: 'equatorial',
      bodies: { items: {} },
      debug: { siteSeatOffsetsM: {} },
    },
    selection: { hover: null, select: null, focus: null },
    selectionRows: { hover: null, select: null, focus: null },
    selectionKindRows: overrides.selectionKindRows ?? [],
    slabRows: [],
    visibilityEntries: [],
    terrainHeightAt: datumOnlyTerrainHeight,
    cameraRuntime: {
      register: { pose: absoluteArm(LAST_POSE) },
      outputs: {
        displayed: absoluteArm(LAST_POSE),
        projection: PROJECTION,
        frustum: symmetricFrustum(PROJECTION.fovYRad, PROJECTION.aspect),
        simDays: LAST_SIM_DAYS,
        upBasis: ORIENTATION_FRAMES.equatorial,
      },
    },
    picking: { pickInFlight: false },
  } as unknown as EngineState;
}

function makeCanvas(width = 1920, height = 1080): HTMLCanvasElement {
  return { width, height } as unknown as HTMLCanvasElement;
}

describe('pickFrameContext', () => {
  it('returns null before the engine is ready', () => {
    // Missing a core gate handle makes `deriveFrameContext` report not-ready, so `pickFrameContext`
    // returns null. A null `galaxyPointRenderer` alone does not block the pick context.
    expect(pickFrameContext(makeState({ booted: false }), makeCanvas())).toBeNull();
    expect(pickFrameContext(makeState({ renderTargets: null }), makeCanvas())).toBeNull();
    expect(pickFrameContext(makeState({ compositor: null }), makeCanvas())).toBeNull();
  });

  it('is null under a non-pickable rig', () => {
    // Dome has no single cursor ray to pick against — VIEW_RIGS.dome.pickable
    // is false, and this must gate before any of the ready-state derivation
    // below, or a dome click would resolve against the unseen main view.
    expect(pickFrameContext(makeState({ viewRig: 'dome' }), makeCanvas())).toBeNull();
  });

  it('reproduces the frame’s camera from register.pose + projection', () => {
    const state = makeState();
    const canvas = makeCanvas();
    const ctx = pickFrameContext(state, canvas);
    expect(ctx).not.toBeNull();
    if (ctx === null) return;

    const basis = ORIENTATION_FRAMES[state.settings.orientation];
    const expected = canvasViewOf(
      state,
      {
        cam: assembleOrbitCamera(LAST_POSE, state.cameraRuntime.outputs.projection, basis, basis),
        arm: absoluteArm(LAST_POSE),
        altitudeMpc: pivotSurfaceRangeMpc(absoluteArm(LAST_POSE), LAST_POSE.distance, null),
        nowMs: 0,
        // simDays does not affect the view-projection this test compares; any
        // valid epoch reproduces the same vp.
        simDays: 0,
        bodyStates: deriveBodyStates(0),
      },
      { width: canvas.width, height: canvas.height },
    );
    expect(expected).not.toBeNull();
    if (expected === null) return;
    expect(Array.from(ctx.vp)).toEqual(Array.from(expected.vp));
  });

  it('derives at the last FRAME instant even after a between-frames J2000 derive', () => {
    // The poison scenario: a construction-time / selection-time caller runs
    // `deriveBodyStates(CONST_J2000)` in the gap between the last frame and this
    // pick (e.g. `extractSelectionRow`). If the pick read the derive memo's
    // cached key it would re-derive pickable bodies at J2000 while the screen
    // still shows LAST_SIM_DAYS — a pick/draw epoch desync. Single-writer state
    // (`cameraRuntime.outputs.simDays`, written only by runFrame) is immune:
    // the memo write does not touch it, so the pick stays at the frame instant.
    const state = makeState();
    deriveBodyStates(CONST_J2000);
    const ctx = pickFrameContext(state, makeCanvas());
    expect(ctx).not.toBeNull();
    if (ctx === null) return;
    expect(ctx.snapshot.simDays).toBe(LAST_SIM_DAYS);
    expect(ctx.snapshot.simDays).not.toBe(CONST_J2000);
  });

  it('carries the drawn frame’s focus, so a pick excludes what that frame dimmed', () => {
    const lastFocus: FocusUniformsValue = {
      center: [1, 2, 3],
      apparentRadiusMpc: 1e-5,
      physicalRadiusMpc: 3e-6,
      blend: 1,
    };
    const ctx = pickFrameContext(
      makeState({
        lastFocus: { uniforms: lastFocus, blend: 1, ref: { type: 'structure', id: 'virgo' } },
        selectionKindRows: [{ type: 'structure', encodePick: () => 42 }],
      }),
      makeCanvas(),
    );
    expect(ctx?.snapshot.focus).toBe(lastFocus);
    expect(ctx?.snapshot.focusBlend).toBe(1);
    expect(ctx?.snapshot.focusPickId).toBe(42);
  });

  it('carries the recession blend, not the sphere’s', () => {
    const ctx = pickFrameContext(
      makeState({
        lastFocus: { uniforms: ZERO_FOCUS, blend: 1, ref: { type: 'stellarStream', slug: 'gd-1' } },
        selectionKindRows: [{ type: 'stellarStream', encodePick: () => 7 }],
      }),
      makeCanvas(),
    );
    expect(ctx?.snapshot.focus.blend).toBe(0);
    expect(ctx?.snapshot.focusBlend).toBe(1);
    expect(ctx?.snapshot.focusPickId).toBe(7);
  });
});
