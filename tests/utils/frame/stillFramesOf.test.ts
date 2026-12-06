import { describe, expect, it } from 'vitest';
import type { FrameView } from '../../../src/@types/engine/frame/FrameView';
import type { StillAnchor } from '../../../src/@types/engine/frame/StillAnchor';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { stillFramesOf } from '../../../src/utils/frame/stillFramesOf';
import { stillAnchorOf } from '../../../src/utils/frame/stillAnchorOf';
import { createOrbitCamera } from '../../../src/utils/camera/orbitCamera/createOrbitCamera';
import { computeViewProj } from '../../../src/utils/camera/projection/computeViewProj';
import { symmetricFrustum } from '../../../src/utils/camera/frustum/symmetricFrustum';

// The perf scenarios' Earth target, and Earth's orbital step per 60 Hz frame (~30 km/s · 16.7 ms).
const EARTH: Vec3 = [-8.5882588e-13, 4.3023659e-12, 1.8652815e-12];
const EARTH_STEP_MPC: Vec3 = [-1.6e-20, 4e-21, 1.7e-21];
const SIZE = { width: 1600, height: 900 };

type Pose = { target: Vec3; distance: number; yaw: number; fovYRad: number };
type View = Pick<FrameView, 'vp' | 'drawCamPos' | 'canvasSize' | 'drawPxPerRad'>;

// 3 kpc out: inside the cosmic web's band, close enough that the f64 eye follows Earth's step.
const REST: Pose = { target: EARTH, distance: 0.003, yaw: 1.3857, fovYRad: Math.PI / 3 };

function viewAt(pose: Pose, sizePx = SIZE): View {
  const cam = createOrbitCamera({ ...pose, pitch: 0.7126, aspect: 16 / 9, near: 0.01, far: 8e4 });
  const frustum = symmetricFrustum(cam.fovYRad, cam.aspect);
  return {
    vp: computeViewProj(cam, frustum),
    drawCamPos: cam.position,
    canvasSize: sizePx,
    drawPxPerRad: sizePx.height / (2 * frustum.tanUp),
  };
}

const anchorAt = (pose: Pose, stillFrames = 4): StillAnchor => ({
  ...viewAt(pose),
  stillFrames,
});

describe('stillFramesOf', () => {
  it('no anchor → 0', () => {
    expect(stillFramesOf(undefined, viewAt(REST))).toBe(0);
  });

  it('a camera following Earth stays still while its f32 vp re-rounds', () => {
    let anchor: StillAnchor | undefined;
    let reRounded = 0;
    for (let frame = 0; frame <= 600; frame++) {
      const target = EARTH.map((v, k) => v + frame * EARTH_STEP_MPC[k]!) as Vec3;
      const view = viewAt({ ...REST, target });
      if (anchor !== undefined && view.vp.some((v, i) => v !== anchor!.vp[i])) reRounded++;
      anchor = stillAnchorOf(anchor, { ...view, stillFrames: stillFramesOf(anchor, view) });
    }
    expect(reRounded).toBeGreaterThan(0);
    expect(anchor!.stillFrames).toBe(600);
  });

  it("Earth's spin 500 km up holds still per frame; its drift adds up to a restart", () => {
    const ground: Pose = { ...REST, distance: 1.6e-17 };
    const spinPerFrame = 7.3e-5 / 60;
    let anchor: StillAnchor | undefined;
    const runs: number[] = [];
    for (let frame = 0; frame <= 600; frame++) {
      const view = viewAt({ ...ground, yaw: ground.yaw + frame * spinPerFrame });
      const stillFrames = stillFramesOf(anchor, view);
      if (stillFrames === 0 && anchor !== undefined) runs.push(anchor.stillFrames);
      anchor = stillAnchorOf(anchor, { ...view, stillFrames });
    }
    expect(runs.length).toBeGreaterThan(0);
    expect(Math.min(...runs)).toBeGreaterThan(100);
  });

  it.each<[string, Partial<Pose>]>([
    ['an orbit of 1 px', { yaw: REST.yaw + 1 / 780 }],
    ['a 1 % zoom', { distance: REST.distance * 0.99 }],
    ['a pan of a thousandth of the distance', { target: [EARTH[0] + 3e-6, EARTH[1], EARTH[2]] }],
    ['a fov change', { fovYRad: REST.fovYRad * 0.999 }],
  ])('%s restarts at once', (_, change) => {
    expect(stillFramesOf(anchorAt(REST), viewAt({ ...REST, ...change }))).toBe(0);
  });

  it('a resize restarts', () => {
    expect(stillFramesOf(anchorAt(REST), viewAt(REST, { width: 1600, height: 901 }))).toBe(0);
  });
});
