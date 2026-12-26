/**
 * commitOnEdge — the per-frame commit-on-edge contract: on the frame the
 * active driver changes, if the departing driver declared `commitsOnEdge`
 * (tween, autoRotate, clip — not orbitDrag/resting), `commitCameraPose` of the
 * register fires exactly once. Driven through the real `stepCameraRuntime`
 * against the driver table + Redux store; no GPU, no `runFrame` body.
 */

import { describe, it, expect, vi } from 'vitest';

import {
  commitCameraPose,
  startCameraTween,
  cancelCameraTween,
  setAutoRotate,
  clipStarted,
  clipEnded,
} from '../../../../../src/state/camera/cameraIntentSlice';
import {
  inputConsumed,
  inputGestureEnded,
  inputGestureStarted,
} from '../../../../../src/state/input/inputSlice';
import { DEFAULT_ORIENTATION } from '../../../../../src/data/defaults';
import type { ClipData } from '../../../../../src/@types/animation/ClipData';
import { pickWinner } from '../../../../../src/services/engine/camera/drivers/cameraDrivers';
import { advanceEpoch } from '../../../../../src/services/engine/camera/drivers/cameraEpochs';
import { makeCameraSimHarness } from '../../../../helpers/camera/makeCameraSimHarness';
import { simulateCameraFrame } from '../../../../helpers/camera/simulateCameraFrame';
import type { CameraSimHarness } from '../../../../helpers/camera/CameraSimHarness';
import type { CameraPose } from '../../../../../src/@types/camera/pose/CameraPose';
import { absoluteArm } from '../../../../../src/utils/camera/arms/absoluteArm';
import { worldArmOf } from '../../../../fixtures/worldArmOf';
import type { FramedCameraPose } from '../../../../../src/@types/camera/pose/FramedCameraPose';
import { asSceneBodyId } from '../../../../../src/utils/scene/asSceneBodyId';

/**
 * The commit-on-edge contract drives the driver table + Redux store directly
 * (no GPU, no `runFrame` body), so the shared sim harness's boot focus/pose
 * are noise — every test seeds exactly the state it needs.
 */
function makeHarness() {
  return makeCameraSimHarness({ focusBody: null, bootHR: null });
}

/** One frame, with the clip row advanced here as the clip player would. */
function simulateFrame(
  harness: CameraSimHarness,
  nowMs: number,
): { pose: FramedCameraPose; activeId: string; committed: boolean } {
  const { clip } = harness.state.cameraRuntime.epochs;
  return simulateCameraFrame(
    harness,
    nowMs,
    advanceEpoch(clip, harness.store.getState().camera.intent.clip, nowMs),
  );
}

describe('commitOnEdge — tween settles', () => {
  it('tween active: no commit fires while the tween is still the winner', () => {
    const harness = makeHarness();
    const { store, state } = harness;

    // Install a long-running tween (1000 ms).
    store.dispatch(
      startCameraTween({
        from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 },
        to: { target: [10, 0, 0], yaw: 1, pitch: 0, distance: 50 },
        motion: { style: 'eased', durationMs: 1000, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    // Seed register.winner to 'tween' so the tween is treated as already active
    // from frame 0 (no edge on the first frame of a tween).
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    // Run several frames in the middle of the tween.
    let anyCommit = false;
    for (let t = 100; t < 900; t += 100) {
      const { committed } = simulateFrame(harness, t);
      if (committed) anyCommit = true;
    }

    expect(anyCommit).toBe(false);
  });

  it('cancelCameraTween is dispatched exactly once when elapsed >= durationMs', () => {
    const harness = makeHarness();
    const { store, state } = harness;
    const dispatch = vi.spyOn(store, 'dispatch');

    store.dispatch(
      startCameraTween({
        from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 },
        to: { target: [0, 0, 0], yaw: 1, pitch: 0, distance: 50 },
        motion: { style: 'eased', durationMs: 200, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    // Arrival frame starts the epoch (elapsed 0); subsequent frames read off it.
    simulateFrame(harness, 0); // arrival: starts the epoch
    simulateFrame(harness, 100); // elapsed 100, mid-tween
    simulateFrame(harness, 200); // elapsed 200 >= durationMs → cancel

    const cancelActions = dispatch.mock.calls
      .map(([a]) => a)
      .filter(
        (a): a is ReturnType<typeof cancelCameraTween> =>
          typeof a === 'object' &&
          a !== null &&
          (a as { type: string }).type === 'camera/intent/cancelCameraTween',
      );
    expect(cancelActions).toHaveLength(1);
  });

  it('commitCameraPose fires on the frame AFTER cancelCameraTween (deactivation edge)', () => {
    const harness = makeHarness();
    const { store, state } = harness;

    store.dispatch(
      startCameraTween({
        from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 },
        to: { target: [0, 0, 0], yaw: 1, pitch: 0, distance: 50 },
        motion: { style: 'eased', durationMs: 200, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    simulateFrame(harness, 0); // arrival: starts the epoch
    // Cancel frame: elapsed 200 >= durationMs, cancelCameraTween dispatched,
    // driver STILL shows as 'tween' this frame (cancel takes effect next frame).
    const frame1 = simulateFrame(harness, 200); // cancel frame
    expect(frame1.committed).toBe(false); // no commit on the cancel frame

    // Frame after cancel: tween is null → driver changes from 'tween' to 'resting'
    // → commit-on-edge fires.
    const frame2 = simulateFrame(harness, 220); // deactivation edge
    expect(frame2.committed).toBe(true);
  });

  it('commit bakes the saturated `to` pose into base (register.pose on the cancel frame == to)', () => {
    const harness = makeHarness();
    const { store, state } = harness;
    const TO: CameraPose = { target: [5, 10, 15], yaw: 2.5, pitch: -0.3, distance: 40 };

    store.dispatch(
      startCameraTween({
        from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 },
        to: TO,
        motion: { style: 'eased', durationMs: 200, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    simulateFrame(harness, 0); // arrival: starts the epoch
    simulateFrame(harness, 200); // cancel frame: elapsed 200 >= durationMs, register.pose := saturated TO
    simulateFrame(harness, 220); // commit frame: base := register.pose == TO

    const base = worldArmOf(store.getState().camera.intent.base);
    expect(base.yaw).toBeCloseTo(TO.yaw, 6);
    expect(base.pitch).toBeCloseTo(TO.pitch, 6);
    expect(base.distance).toBeCloseTo(TO.distance, 6);
    expect(Array.from(base.target as number[])).toEqual([5, 10, 15]);
  });

  it('the deactivation frame RENDERS the committed pose, not the stale base (no edge flicker)', () => {
    // Commit-on-edge fires AFTER produce, so on the deactivation frame the
    // resting driver reads the pre-commit base. Without the renderPose
    // override the frame would flash the pre-tween pose (PRE) for one frame
    // before the next frame snaps to the target.
    const harness = makeHarness();
    const { store, state } = harness;
    const PRE: CameraPose = { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 };
    const TO: CameraPose = { target: [5, 10, 15], yaw: 2.5, pitch: -0.3, distance: 40 };

    store.dispatch(commitCameraPose(absoluteArm(PRE)));
    store.dispatch(
      startCameraTween({
        from: PRE,
        to: TO,
        motion: { style: 'eased', durationMs: 200, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    simulateFrame(harness, 0); // arrival: starts the epoch
    simulateFrame(harness, 200); // cancel frame: register.pose := saturated TO
    const edge = simulateFrame(harness, 220); // deactivation edge

    expect(edge.activeId).toBe('resting');
    expect(edge.committed).toBe(true);
    // The rendered pose is the committed target, NOT the stale pre-tween base.
    expect(worldArmOf(edge.pose).yaw).toBeCloseTo(TO.yaw, 6);
    expect(worldArmOf(edge.pose).distance).toBeCloseTo(TO.distance, 6);
  });
});

describe('commitOnEdge — auto-rotate deactivation', () => {
  it('commitCameraPose fires exactly once when auto-rotate turns off', () => {
    const harness = makeHarness();
    const { store, state } = harness;

    // Activate auto-rotate.
    store.dispatch(setAutoRotate({ active: true, rate: 0.000873 }));
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'autoRotate' },
    };

    // Run one frame with auto-rotate still active.
    const frame1 = simulateFrame(harness, 1000);
    expect(frame1.activeId).toBe('autoRotate');
    expect(frame1.committed).toBe(false);

    // Turn off auto-rotate.
    store.dispatch(setAutoRotate({ active: false, rate: 0.000873 }));

    // Next frame: driver changes away from 'autoRotate' → commit fires.
    const frame2 = simulateFrame(harness, 1016);
    expect(frame2.activeId).toBe('resting');
    expect(frame2.committed).toBe(true);

    // Subsequent frame: no further commit (driver is already 'resting', no edge).
    const frame3 = simulateFrame(harness, 1032);
    expect(frame3.committed).toBe(false);
  });
});

describe('commitOnEdge — no-jump-on-grab', () => {
  it('register.pose during a tween reflects the visible pose, not base', () => {
    // If drag seeding reads `register.pose` (as it should), grabbing during
    // a tween never snaps to the stale `base`. This test verifies that after a
    // tween runs for a few frames, `register.pose` differs from `base`.
    const harness = makeHarness();
    const { store, state } = harness;

    const BASE_POSE: CameraPose = { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 };
    store.dispatch(commitCameraPose(absoluteArm(BASE_POSE)));
    store.dispatch(
      startCameraTween({
        from: BASE_POSE,
        to: { target: [10, 0, 0], yaw: 1, pitch: 0, distance: 50 },
        motion: { style: 'eased', durationMs: 1000, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    simulateFrame(harness, 0); // arrival: starts the epoch, elapsed 0, register.pose == from == base
    simulateFrame(harness, 500); // elapsed 500/1000 → yaw interpolated between 0 and 1

    // `register.pose` must NOT equal the stale `base` (which is still
    // the pre-tween committed pose).
    const lastPose = worldArmOf(state.cameraRuntime.register.pose);
    const base = worldArmOf(store.getState().camera.intent.base);
    // After 500ms of a 1000ms tween the yaw is somewhere between 0 and 1.
    expect(lastPose.yaw).not.toBe(base.yaw);
  });

  it('grab mid-tween commits the displaced tween pose into base (tween→orbitDrag edge)', () => {
    // When the user grabs during a tween, the commit-on-edge guard fires because
    // the prev driver was 'tween'. This bakes the displaced tween's last pose into
    // `base` so the drag seeds from `register.pose` and the final pose is jump-free.
    // orbitDrag is excluded from triggering a commit only as the PREV driver, not
    // as the incoming one — design §6 no-jump guarantee.
    const harness = makeHarness();
    const { store, state } = harness;

    store.dispatch(
      startCameraTween({
        from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100 },
        to: { target: [10, 0, 0], yaw: 1, pitch: 0, distance: 50 },
        motion: { style: 'eased', durationMs: 1000, ease: 'easeOutCubic' },
        frame: DEFAULT_ORIENTATION,
      }),
    );
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'tween' },
    };

    simulateFrame(harness, 0); // arrival: starts the epoch
    // Mid-tween frame.
    simulateFrame(harness, 300);

    // User grabs — orbitDrag (priority 80) takes over.
    store.dispatch(inputGestureStarted({ source: 'canvas', intent: 'orbit' }));

    // Frame with drag active: prev driver was 'tween', new is 'orbitDrag'.
    // Commit-on-edge fires because prev === 'tween', baking the tween pose into base.
    const { committed, activeId } = simulateFrame(harness, 316);

    expect(activeId).toBe('orbitDrag');
    // commit-on-edge fires for tween→orbitDrag (prev is 'tween')
    expect(committed).toBe(true);

    // Cleanup.
    store.dispatch(inputGestureEnded({ source: 'canvas' }));
  });
});

describe('commitOnEdge — clip deactivation', () => {
  it('commit fires when a clip deactivates (clip → null edge)', () => {
    // clip declares commitsOnEdge: true, so the frame after clipEnded() must
    // dispatch commitCameraPose exactly once.
    const harness = makeHarness();
    const { store, state } = harness;

    const START_POSE: CameraPose = { target: [1, 2, 3], yaw: 0.5, pitch: 0.1, distance: 80 };
    const clip: ClipData = { start: START_POSE, timeline: [] };

    // Activate the clip driver. `frame` matches the store's default orientation
    // so the driver's re-encode is a no-op — this test only cares about the
    // commit-on-edge boolean, not the pose value.
    store.dispatch(
      clipStarted({ data: clip, frame: DEFAULT_ORIENTATION, by: 'player', atEnd: 'revert' }),
    );
    // Seed register.winner so there's no spurious commit on the first frame.
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'clip' },
    };

    // Run one frame with the clip active — no commit expected.
    const frame1 = simulateFrame(harness, 0);
    expect(frame1.activeId).toBe('clip');
    expect(frame1.committed).toBe(false);

    // Deactivate the clip.
    store.dispatch(clipEnded());

    // Next frame: driver changes from 'clip' to 'resting' → commit fires.
    const frame2 = simulateFrame(harness, 16);
    expect(frame2.activeId).toBe('resting');
    expect(frame2.committed).toBe(true);
  });

  it('commit does NOT fire on an orbitDrag deactivation edge', () => {
    // orbitDrag has no commitsOnEdge; the release commits through the replay instead.
    const harness = makeHarness();
    const { store, state } = harness;

    store.dispatch(inputGestureStarted({ source: 'canvas', intent: 'orbit' }));
    state.cameraRuntime = {
      ...state.cameraRuntime,
      register: { ...state.cameraRuntime.register, winner: 'orbitDrag' },
    };

    // Frame with drag active — no commit.
    const frame1 = simulateFrame(harness, 0);
    expect(frame1.activeId).toBe('orbitDrag');
    expect(frame1.committed).toBe(false);

    // End the gesture, minus its drained end: the replay's release commit
    // would hide whether the edge itself commits.
    store.dispatch(inputGestureEnded({ source: 'canvas' }));
    store.dispatch(inputConsumed());

    // Next frame: driver changes from 'orbitDrag' to 'resting' — no commit
    // because orbitDrag does not declare commitsOnEdge.
    const frame2 = simulateFrame(harness, 16);
    expect(frame2.activeId).toBe('resting');
    expect(frame2.committed).toBe(false);
  });

  it('a playing clip keeps the camera against a body-arm gesture', () => {
    // Taking the camera for a held gesture and handing it back to a clip whose
    // commit-on-edge bakes its OWN final pose would discard the gesture whole
    // at pointerup. The gesture row serves both arms at 80; the clip's 95
    // outranks it either way: a clip is not drag-interruptible.
    const { store, deps } = makeHarness();
    const drivers = deps.controlSchemes.cosmomap.drivers;

    // The rows read `base.frame` only, so the pose value is irrelevant here.
    store.dispatch(
      commitCameraPose({
        frame: { body: asSceneBodyId('earth') },
        pose: {
          bodyId: asSceneBodyId('earth'),
          anchorLocalM: [0, 0, 0],
          eyeRelAnchorM: [0, 0, 1e7],
          basisLocal: [1, 0, 0, 0, 1, 0, 0, 0, -1],
        },
      }),
    );
    store.dispatch(inputGestureStarted({ source: 'canvas', intent: 'orbit' }));
    expect(
      pickWinner(drivers, store.getState(), {
        approachDone: false,
        dragClaimed: false,
        navMoving: false,
      }).id,
    ).toBe('orbitDrag');

    store.dispatch(
      clipStarted({
        data: { start: { target: [1, 2, 3], yaw: 0, pitch: 0, distance: 80 }, timeline: [] },
        frame: DEFAULT_ORIENTATION,
        by: 'player',
        atEnd: 'revert',
      }),
    );
    expect(
      pickWinner(drivers, store.getState(), {
        approachDone: false,
        dragClaimed: false,
        navMoving: false,
      }).id,
    ).toBe('clip');
  });
});
