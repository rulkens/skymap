/**
 * cameraDrivers — the camera-driver table and its resolver. Among the drivers
 * active this frame the highest `priority` wins and ONLY its `pose` is used:
 * one author per frame, no blending; precedence is data, not call order.
 * Priorities: clip 95 > orbitDrag 80 > tween 60 > (an exhibit row, lifted in by
 * `composeControlSchemes`; the timeline's is 58) > followApproach 55 > autoRotate 20 >
 * followHold 10 > resting 0 (gaps are headroom). Body focus is
 * un-braided: the focused body owns the PIVOT (applied by the frame-loop pin to
 * every driver flagged `pivotsOnFocusedBody`), the winning driver owns the
 * orbit terms — which is why the follow HOLD sits below autoRotate and the drag.
 */

import type { BodyState } from '../../../../@types/scene/BodyState';
import type { CameraDriver } from '../../../../@types/engine/camera/CameraDriver';
import type { DriverActivity } from '../../../../@types/engine/camera/DriverActivity';
import type { DriverCtx } from '../../../../@types/engine/camera/DriverCtx';
import type { FramedCameraPose } from '../../../../@types/camera/pose/FramedCameraPose';
import type { FramedClipPose } from '../../../../@types/animation/FramedClipPose';
import type { Mat3 } from '../../../../@types/math/Mat3';
import type { TerrainHeightAtLookup } from '../../../../@types/camera/terrain/TerrainHeightAtLookup';
import type { RootState } from '../../../../store/types';
import type { CameraEpochs } from '../../../../@types/engine/camera/CameraEpochs';
import type { FollowMemory } from '../../../../@types/engine/camera/FollowMemory';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { CameraPose } from '../../../../@types/camera/pose/CameraPose';
import { absoluteArm } from '../../../../utils/camera/arms/absoluteArm';
import { clipOwnsCamera } from '../../../../utils/camera/clipOwnsCamera';
import { eyeMpcOf } from '../../../../utils/camera/orbitPose/eyeMpcOf';
import { orbitAnglesLookingAlong } from '../../../../utils/camera/orbitPose/orbitAnglesLookingAlong';
import { focusMoveClip } from '../clips/focusMoveClip';
import { focusMoveDurationMs } from '../clips/focusMoveDurationMs';
import { focusMotionRowOf } from '../clips/focusMotionRowOf';
import { EASE } from '../../animation/ease';
import { spinAutoRotate } from '../input/spinAutoRotate';
import { elapsedMs } from './cameraEpochs';
import { evaluateFramedClip } from '../clips/evaluateClip';
import { reencodePose } from './utils/reencodePose';
import { framingPose } from '../framing/framingPose';
import { ORIENTATION_FRAMES } from '../../../../data/orientation/orientationFrames';
import { liveBodyPosition } from '../bodyFrame/liveBodyPosition';
import { bodyMovesThisFrame } from '../../../../utils/scene/bodyMovesThisFrame';
import { EASED_FOCUS_EASE } from '../../../../data/camera/focusMoveDefaults';
import { lerp } from '../../../../../packages/shared/src/utils/math/lerp';
import { isWorldArm } from '../arms/world/isWorldArm';
import { rowFor } from '../arms/rowFor';
import { selectGestureHeld } from '../../../../state/input/selectors';
import { selectionDriver } from '../../../../utils/selection/selectionDriver';
import type { PositionedId } from '../../../../@types/scene/PositionedId';

/** The frame's single author: highest `priority` among the active rows. */
export function pickWinner(
  drivers: readonly CameraDriver[],
  s: RootState,
  activity: DriverActivity,
): CameraDriver {
  let winner: CameraDriver | null = null;
  for (const d of drivers) {
    if (!d.isActive(s, activity)) continue;
    if (winner === null || d.priority > winner.priority) winner = d;
  }
  // Only an empty table reaches the fallback; `resting` is always active.
  return winner ?? drivers[0]!;
}

/** `epochs` must already be advanced for this frame (the step does it once, at the winner). */
export function elapsedForWinner(
  winner: CameraDriver,
  epochs: CameraEpochs,
  nowMs: number,
): number {
  return winner.epoch === undefined ? 0 : elapsedMs(epochs[winner.epoch], nowMs);
}

/** The no-memory default; exported so a fixture pinning the memory never branches on null. */
export const NO_FOLLOW_MEMORY: FollowMemory = {
  from: null,
  distanceTarget: null,
  durationMs: null,
  panOffset: [0, 0, 0],
  saturated: false,
};

/** A debt paid by a row that DELIVERS the framing: the capture rides where one
 * exists — a pan strafe and a committed zoom are the focus row's, not the
 * delivering driver's — and a fresh memory carries none, so the first produce
 * reads the delivered pose itself. */
export function settledMemory(mem: FollowMemory | null): FollowMemory {
  return { ...(mem ?? NO_FOLLOW_MEMORY), saturated: true };
}

/**
 * Both follow rows want a body the sim clock MOVES: a static focus (a famous
 * star, the Sun) carries a position but is not followed.
 */
function followsFocus(s: RootState): boolean {
  return bodyMovesThisFrame(s.selectionRows.focus);
}

/**
 * One produce for both follow rows: same pose, same returned memory, and the
 * ease reads the same `follow` epoch. The approach yields only AFTER a frame it
 * saturated, so the hand-off pose is `lerp(_, _, 1)` on both sides — identical
 * bit for bit, whatever the frame phase.
 */
function followPose(
  ctx: DriverCtx,
  mem: FollowMemory | null,
): { readonly pose: FramedCameraPose; readonly memory: FollowMemory | null } {
  const s = ctx.state;
  const focus = s.selectionRows.focus;
  const livePos = liveBodyPosition(focus, ctx.bodies);
  const driver = selectionDriver(focus);
  // Null-guard keeps the arm total; isActive already proved a moving body.
  if (focus === null || driver === null || driver.poseId === null || livePos === null) {
    return { pose: s.camera.intent.base, memory: mem };
  }
  // The pose eased TOWARD, in world terms whatever arm the regime is in — by
  // reference in the world arm, so its numbers are untouched. The produce stays
  // a world pose below it too: the fold refolds it into the arm geometry picks,
  // which is how an approach that starts inside an arm the focus hosts gets to
  // fly at all.
  const committed = ctx.committedWorld;

  // Captured ONCE per activation (`runFrame` nulls the memory on the focus
  // edge) through the EYE, not the angles: `approachTiltedPose` is eye-preserving
  // by construction, so authored and displayed registers now yield an
  // identical capture (why eye, not angle, is carried across — R12b-1).
  // Eye-preserving against the NEW target: `from` is read against
  // `livePos` below, so a capture relative to the OLD target silently
  // changes meaning on a body switch — an Earth-orbit distance read from
  // Saturn's centre is INSIDE Saturn, where the fold engages and the
  // absolute-arm gate strands the camera.
  const memory = mem ?? NO_FOLLOW_MEMORY;
  let from = memory.from;
  let durationMs = memory.durationMs;
  // The duration is captured with `from`, so a slider drag never re-times a flight.
  if (from === null || durationMs === null) {
    const cur = ctx.authoredWorld;
    const pb = ctx.poseBasis;
    const eye = eyeMpcOf(cur, pb);
    const rel: Vec3 = [livePos[0] - eye[0], livePos[1] - eye[1], livePos[2] - eye[2]];
    const ang = orbitAnglesLookingAlong(rel, pb);
    from = {
      target: [livePos[0], livePos[1], livePos[2]],
      yaw: ang.yaw,
      pitch: ang.pitch,
      distance: Math.hypot(rel[0], rel[1], rel[2]),
      roll: cur.roll,
      lookOffset: cur.lookOffset,
    };
    durationMs = s.settings.focusMoves.eased.durationMs;
  }

  // Distance target, two sources (see FollowMemory): a fresh focus seeds
  // the framing distance — `framingPose`'s, the one every arrival lands on,
  // so the approach never glides off it; follow re-winning after a drag committed a zoom
  // (last frame's winner was some OTHER row, same focus ref) re-captures
  // `base.distance` so the zoom sticks.
  // A third source is the wheel: `base` is invisible while a follow row wins
  // (it re-asserts its own target every frame), so the notch a following
  // camera swallows arrives already resolved to a distance and is simply
  // adopted. The drain only routes one with a target already captured and
  // a follow row winning last frame, so the three sources never compete.
  let distanceTarget = memory.distanceTarget;
  if (distanceTarget === null) {
    // A SETTLED debt is already framed — hold what the delivering driver left;
    // only an owed one seeds the framing distance.
    distanceTarget = memory.saturated
      ? committed.distance
      : framingPose(focus, ctx.projection.fovYRad, from).distance;
  } else if (!ctx.lastWinnerRidesWheel) {
    distanceTarget = committed.distance;
  } else if (ctx.followDistanceTarget !== null) {
    distanceTarget = ctx.followDistanceTarget;
  }

  // The debt, not the clock, decides the ease is over: settled means the framing
  // was delivered, whatever the epoch reads.
  const t = memory.saturated ? 1 : EASE[EASED_FOCUS_EASE](ctx.elapsedMs / durationMs);
  return {
    pose: absoluteArm({
      target: livePos,
      // Eases toward the committed base: honours a post-follow drag, keeps heading when un-dragged.
      yaw: lerp(from.yaw, committed.yaw, t),
      pitch: lerp(from.pitch, committed.pitch, t),
      distance: lerp(from.distance, distanceTarget, t),
      // Roll rides like yaw/pitch: the approach frame-alignment (ruling 8)
      // lands per wheel notch, and dropping it pinned a followed approach
      // to scene-frame up until the engage edge.
      roll: lerp(from.roll ?? 0, committed.roll ?? 0, t),
      lookOffset: easedLookOffset(from, committed, t),
    }),
    memory: { from, distanceTarget, durationMs, panOffset: memory.panOffset, saturated: t >= 1 },
  };
}

/** Absent on both ends stays absent, so a pose without an offset keeps its shape. */
function easedLookOffset(from: CameraPose, to: CameraPose, t: number): Vec2 | undefined {
  if (from.lookOffset === undefined && to.lookOffset === undefined) return undefined;
  const [fy, fp] = from.lookOffset ?? [0, 0];
  const [ty, tp] = to.lookOffset ?? [0, 0];
  return [lerp(fy, ty, t), lerp(fp, tp, t)];
}

/**
 * The exit both keyframe rows share: the arm's own `decode` reads the channels
 * (spec §8), then an absolute reading is re-encoded from the clip's pinned basis
 * into the CURRENT one (by reference when they match). The re-encode stays
 * OUTSIDE the cell: neither basis is an arm fact, and a body arm's angles are
 * about the body's own axes, which no orientation frame touches.
 */
function framedClipArm(
  evaluated: FramedClipPose,
  from: Readonly<Mat3>,
  to: Readonly<Mat3>,
  bodies: ReadonlyMap<PositionedId, BodyState>,
  terrainHeightAt: TerrainHeightAtLookup,
): FramedCameraPose {
  const { frame, channels } = evaluated;
  // No decode cell reads a basis TODAY. The day one does — a site row reading
  // `upBasis` — it silently gets the current basis `to` where the clip pinned `from`.
  const decoded = rowFor(frame).channels.decode(channels, frame, {
    bodies,
    poseBasis: to,
    upBasis: to,
    terrainHeightAt,
  });
  return isWorldArm(decoded) ? absoluteArm(reencodePose(decoded.pose, from, to)) : decoded;
}

/** Core's seven rows. Constant data: a driver sees the frame only through its `ctx`. */
export const CAMERA_DRIVERS: readonly CameraDriver[] = [
  {
    id: 'clip',
    priority: 95,
    epoch: 'clip',
    deliversFraming: true,
    // Holds the camera above orbitDrag in EITHER arm: a gesture handed back
    // to a clip whose commit-on-edge bakes its own final pose would be
    // discarded at pointerup (`replayInput` swallows the steps too).
    commitsOnEdge: 'register',
    isActive: (s) => clipOwnsCamera(s.camera.intent),
    // `clip.frame` (pinned at dispatch) is the STEADY basis the path's
    // tangents encode through — a fixed reference keeps `evaluateClip`'s
    // compile cache stable across an orientation switch; the result is
    // re-encoded into the CURRENT frame (by reference when the bases match).
    pose: (ctx, mem) => {
      const s = ctx.state;
      const clip = s.camera.intent.clip!;
      const pinned = ORIENTATION_FRAMES[clip.frame];
      // `clip` IS this playback: a frame leg's start converts once against the
      // bodies of the frame the leg opens on, and a replay re-converts.
      const evaluated = evaluateFramedClip(clip.data, ctx.elapsedMs / 1000, {
        frameBasis: pinned,
        bodies: ctx.bodies,
        playback: clip,
        terrainHeightAt: ctx.terrainHeightAt,
      });
      const { fov } = evaluated.channels;
      return {
        pose: framedClipArm(evaluated, pinned, ctx.poseBasis, ctx.bodies, ctx.terrainHeightAt),
        memory: settledMemory(mem),
        ...(fov === undefined ? {} : { fovYRad: fov }),
      };
    },
  },
  {
    id: 'orbitDrag',
    priority: 80,
    // The pin overwrites the dragged target with the live body, so a drag
    // orbits AROUND a moving body; a no-op on a body arm, so one row serves
    // both arms.
    pivotsOnFocusedBody: true,
    isActive: (s, activity) => selectGestureHeld(s) && !activity.dragClaimed,
    // The AUTHORED register, pre-projection (R12b-1): producing the displayed
    // pose here re-pins its tilted angles and walks the eye every held frame.
    pose: (ctx, mem) => ({ pose: ctx.register, memory: mem }),
  },
  {
    id: 'followApproach',
    ridesWheelTarget: true,
    // 55 keeps the two relationships that matter and nothing else: ABOVE
    // autoRotate (20), or the spin outranks a body switch and the camera never
    // approaches — it holds the old body's distance, which over Saturn is
    // inside the planet with the arm engaged (R14-3); BELOW tween (60), where
    // follow already yields to an explicitly authored move. Not 60: a tie is
    // broken by table order, which is order-dependence, not policy.
    priority: 55,
    epoch: 'follow',
    // Bakes the last follow pose into `base` on focus loss, so lower drivers
    // resume from where the camera is.
    commitsOnEdge: 'register',
    // Idempotent (the pose already targets the body); keeps the pin's rule uniform.
    pivotsOnFocusedBody: true,
    // NOT arm-gated: the approach's job — ease from where the eye is to the
    // focus's framing pose — is stated in world terms and the fold refolds it
    // into whatever arm geometry picks, so an approach owed from inside an arm
    // the focus HOSTS (standing at a rover, focusing its planet) can fly.
    isActive: (s, activity) => followsFocus(s) && !activity.approachDone,
    pose: followPose,
  },
  {
    id: 'followHold',
    ridesWheelTarget: true,
    // The steady follow, back under autoRotate and the drag: once the approach
    // is saturated the row only re-asserts the body's own target, which the
    // pivot pin gives those drivers anyway.
    priority: 10,
    epoch: 'follow',
    commitsOnEdge: 'register',
    pivotsOnFocusedBody: true,
    // Arm-gated where the approach is not (spec §7): the ARM is the hold — a
    // state that co-rotates with the body keeps it centred structurally, and a
    // world pose re-asserted over it would only fight the arm's own channels.
    isActive: (s) => isWorldArm(s.camera.intent.base) && followsFocus(s),
    pose: followPose,
  },
  {
    id: 'tween',
    priority: 60,
    epoch: 'tween',
    deliversFraming: true,
    // Bakes the final pose on deactivation; it is already in the CURRENT
    // frame, so the commit never bakes a stale pinned-frame reading.
    commitsOnEdge: 'register',
    isActive: (s) => s.camera.intent.tween !== null,
    // `tween.frame` (pinned at dispatch) is the STEADY basis `from`/`to` were
    // captured through; `focusMoveClip` memoises by reference so
    // `evaluateClip`'s compile cache reuses tracks across frames.
    pose: (ctx, mem) => {
      const s = ctx.state;
      const tween = s.camera.intent.tween!;
      const pinned = ORIENTATION_FRAMES[tween.frame];
      const evaluated = evaluateFramedClip(focusMoveClip(tween), ctx.elapsedMs / 1000, {
        frameBasis: pinned,
        bodies: ctx.bodies,
        playback: tween,
        terrainHeightAt: ctx.terrainHeightAt,
      });
      const framed = framedClipArm(
        evaluated,
        pinned,
        ctx.poseBasis,
        ctx.bodies,
        ctx.terrainHeightAt,
      );
      // A lens leg (a fly out of the sky) drives the drawn lens as the clip row does.
      const { fov } = evaluated.channels;
      const lens = fov === undefined ? {} : { fovYRad: fov };
      const offset = tween.from.lookOffset;
      if (offset === undefined || !isWorldArm(framed))
        return { pose: framed, memory: settledMemory(mem), ...lens };
      // Clips author no offset channel, so the start pose's eases out here, on
      // the same ease the clip gives every other term.
      const keep =
        1 -
        EASE[focusMotionRowOf(tween.motion).easeOf(tween)](
          ctx.elapsedMs / focusMoveDurationMs(tween),
        );
      const lookOffset: Vec2 = [offset[0] * keep, offset[1] * keep];
      return {
        pose: absoluteArm({ ...framed.pose, lookOffset }),
        memory: settledMemory(mem),
        ...lens,
      };
    },
  },
  {
    id: 'autoRotate',
    priority: 20,
    epoch: 'autoRotate',
    commitsOnEdge: 'register',
    pivotsOnFocusedBody: true,
    // Absolute arm only (spec §7): a yaw spin about the frame pole is not a
    // thing a body-fixed arm expresses.
    isActive: (s) => s.camera.intent.autoRotate.active && isWorldArm(s.camera.intent.base),
    // Spins from the FROZEN base (it only changes on a commit edge), so yaw
    // advances at the cumulative rate, not a per-frame delta off a moving base.
    pose: (ctx, mem) => {
      const base = ctx.state.camera.intent.base;
      // The isActive gate restated as the narrowing TS needs.
      if (!isWorldArm(base)) return { pose: base, memory: mem };
      return {
        pose: absoluteArm(
          spinAutoRotate(base.pose, ctx.state.camera.intent.autoRotate.rate, ctx.elapsedMs),
        ),
        memory: mem,
      };
    },
  },
  {
    id: 'resting',
    priority: 0,
    // Pivots too, so 'every orbit driver pivots on the focused body' holds without exception.
    pivotsOnFocusedBody: true,
    isActive: () => true,
    pose: (ctx, mem) => ({ pose: ctx.state.camera.intent.base, memory: mem }),
  },
];

// Neither row reads a timed channel, so held <-> coast is an edge and each one
// commits the register. Both echo it, as `orbitDrag` does: the navigator's
// nudge already moved it this frame.
const NAVIGATOR_ROW = {
  pivotsOnFocusedBody: true,
  commitsOnEdge: 'register',
  pose: (ctx: DriverCtx, mem: FollowMemory | null) => ({ pose: ctx.register, memory: mem }),
} as const;

/**
 * The openspace table: `CAMERA_DRIVERS` with `orbitDrag` swapped for the
 * navigator's rows. The coast sits at 50, under tween (60) and the follow
 * approach (55), so a focus change preempts it; the held row keeps the drag's
 * 80. An exhibit row claims the drag in this scheme as in cosmomap's.
 */
export const OPENSPACE_DRIVERS: readonly CameraDriver[] = CAMERA_DRIVERS.flatMap((d) =>
  d.id !== 'orbitDrag'
    ? [d]
    : [
        {
          ...NAVIGATOR_ROW,
          id: 'openSpaceHeld',
          priority: 80,
          // Any open gesture, as `orbitDrag`: a pinch, or a drag latched under cosmomap
          // before a toggle, moves the register with no navigator input at all.
          isActive: (s: RootState, a: DriverActivity) => selectGestureHeld(s) && !a.dragClaimed,
        },
        {
          ...NAVIGATOR_ROW,
          id: 'openSpaceCoast',
          priority: 50,
          isActive: (s: RootState, a: DriverActivity) =>
            !selectGestureHeld(s) && a.navMoving && !a.dragClaimed,
        },
      ],
);
