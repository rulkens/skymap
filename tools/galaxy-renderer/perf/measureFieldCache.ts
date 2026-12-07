/**
 * measureFieldCache — the direction cache's costs at one pose, by the driver's
 * own method (a frame is 41 steps plus a readback, minus one step plus a
 * readback, over 40). Build frames are timed one at a time instead, each with
 * its own readback: `sample()` draws a frame, so its time minus a direct
 * frame's `sample()` is what the face step added. The page's own rAF loop is
 * parked for that part, or its frames would build steps between the timed ones.
 */
import type { Page } from '@playwright/test';

import type { FieldCachePerfRow } from '../@types/perf/FieldCachePerfRow';
import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';
import { eyeFixedPose } from '../src/engine/camera/utils/eyeFixedPose';
import { orbitEye } from '../src/engine/camera/orbitEye';

/** Head turn per frame in `look`, and orbit per frame in `moving` (rad). */
const TURN_PER_FRAME = 0.01;
const LOOK_FRAMES = 600;

/** Page code as a string: tsx injects `__name` into serialised functions, which the page lacks. */
const CACHE_BODY = `async ({ pose, lookPoses, base, turn }) => {
  const e = window.__probeEngine;
  const counts = window.__gpuCounts;
  const submits = () => counts.submit ?? 0;
  const status = () => e.fieldCacheStatus();
  const untilReady = () => {
    for (let i = 0; i < 600 && status().phase !== 'ready'; i++) e.step();
    if (status().phase !== 'ready') throw new Error('cache never ready: ' + JSON.stringify(status()));
  };
  const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
  const frameMs = async (advance) => {
    const reps = [];
    for (let r = 0; r < 5; r++) {
      let t0 = performance.now();
      advance(); e.step(); await e.sample();
      const one = performance.now() - t0;
      t0 = performance.now();
      for (let i = 0; i < 41; i++) { advance(); e.step(); }
      await e.sample();
      reps.push((performance.now() - t0 - one) / 40);
    }
    return median(reps);
  };
  const still = () => {};
  let frame = 0;
  let movingBuilt = 0;
  const orbit = () => {
    e.setView({ az: pose.az + ++frame * turn });
    movingBuilt = Math.max(movingBuilt, status().built);
  };
  const look = () => e.setView(lookPoses[frame++ % lookPoses.length], true);

  e.setAutoRotate(false);
  e.setRender({ ...base, fieldCache: false });
  e.setView(pose, true);
  for (let i = 0; i < 200; i++) e.step(performance.now() + i * 16);
  await e.sample();
  const direct = await frameMs(still);
  const movingOff = await frameMs(orbit);
  e.setRender({ fieldCache: true });
  // The same arc from the same start: a frame's cost varies along the orbit.
  frame = 0;
  e.setView(pose, true);
  e.step();
  movingBuilt = 0;
  const movingOn = await frameMs(orbit);

  e.setView(pose, true);
  untilReady();
  const hit = await frameMs(still);
  // After the hit frames: the build's scratch is freed one frame after the last step.
  const cacheBytes = status().bytes;
  let before = submits();
  for (let i = 0; i < 40; i++) e.step();
  const submitsHit = (submits() - before) / 40;

  frame = 0;
  const lookMs = await frameMs(look);
  const lookStayedReady = status().phase === 'ready';

  const realRaf = window.requestAnimationFrame;
  let parked = null;
  window.requestAnimationFrame = (tick) => { parked = tick; return 0; };
  await new Promise((resolve) => setTimeout(resolve, 100));
  e.setView(pose, true);
  e.setRender({ fieldCache: false });
  e.step();
  const directSamples = [];
  for (let i = 0; i < 9; i++) {
    const t0 = performance.now();
    await e.sample();
    directSamples.push(performance.now() - t0);
  }
  e.setRender({ fieldCache: true });
  const FRAMES = 40;
  before = submits();
  const buildSamples = [];
  let built = 0;
  for (let i = 0; i < FRAMES; i++) {
    const t0 = performance.now();
    await e.sample();
    const ms = performance.now() - t0;
    if (status().built > built) buildSamples.push(ms);
    built = status().built;
  }
  // Each sample() is one frame submit and one readback submit; the rest are face steps.
  const faceSubmits = submits() - before - 2 * FRAMES;
  window.requestAnimationFrame = realRaf;
  if (parked) realRaf(parked);

  e.setRender({ fieldCache: false });
  e.step();
  const directLast = await frameMs(still);
  return {
    direct, directLast, movingOff, movingOn, movingBuilt, hit, look: lookMs, lookStayedReady,
    directSample: median(directSamples), buildSamples, faceSubmits, submitsHit, cacheBytes,
  };
}`;

export async function measureFieldCache(
  page: Page,
  { name, pose: named }: FieldPerfPose,
  base: object,
): Promise<FieldCachePerfRow> {
  // The target spelled out: `setView` keeps the last one when a pose has none,
  // and the look poses move it.
  const pose = { ...named, target: named.target ?? ([0, 0, 0] as const) };
  const eye = orbitEye(pose.az, pose.el, pose.dist, pose.target);
  const lookPoses = Array.from({ length: LOOK_FRAMES }, (_unused, i) =>
    eyeFixedPose(eye, pose.az + i * TURN_PER_FRAME, pose.el, pose.dist),
  );
  const raw: Omit<FieldCachePerfRow, 'pose' | 'buildMean' | 'buildWorst' | 'buildSteps'> & {
    readonly directSample: number;
    readonly buildSamples: readonly number[];
    readonly faceSubmits: number;
  } = await page.evaluate(
    `(${CACHE_BODY})(${JSON.stringify({ pose, lookPoses, base, turn: TURN_PER_FRAME })})`,
  );
  const { directSample, buildSamples, faceSubmits, ...row } = raw;
  const buildFrames = buildSamples.map((ms) => row.direct + ms - directSample);
  const buildSteps = buildFrames.length;
  return {
    pose: name,
    ...row,
    buildMean: buildFrames.reduce((sum, ms) => sum + ms, 0) / Math.max(1, buildSteps),
    buildWorst: Math.max(0, ...buildFrames),
    buildSteps,
    submitsBuild: 1 + faceSubmits / Math.max(1, buildSteps),
  };
}
