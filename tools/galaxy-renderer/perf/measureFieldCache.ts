/**
 * measureFieldCache — the direction cache's costs at one pose, by the driver's
 * own method (a frame is 41 steps plus a readback, minus one step plus a
 * readback, over 40). Build frames are timed one at a time instead, each with
 * its own readback: `sample()` draws a frame, so its time minus that of the
 * settle frames before it is what the build step added. The page's own rAF
 * loop is parked for that part, or its frames would build steps between the
 * timed ones. One frame's time jumps by milliseconds on a busy machine, so the
 * cube is rebuilt five times and a step's cost is its median over those.
 */
import type { Page } from '@playwright/test';

import type { FieldCachePerfRow } from '../@types/perf/FieldCachePerfRow';
import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';
import { eyeFixedPose } from '../src/engine/camera/utils/eyeFixedPose';
import { orbitEye } from '../src/engine/camera/orbitEye';

/** Head turn per frame in `look`, and orbit per frame in `moving` (rad). */
const TURN_PER_FRAME = 0.01;
const LOOK_FRAMES = 600;
const BUILDS = 5;
/** Of the orbit distance: far past any eye tolerance, far too small to change a frame's cost. */
const NUDGE = 1e-3;

/** Page code as a string: tsx injects `__name` into serialised functions, which the page lacks. */
const CACHE_BODY = `async ({ pose, lookPoses, base, turn, builds, nudge }) => {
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
  const timedSample = async () => {
    const t0 = performance.now();
    await e.sample();
    return performance.now() - t0;
  };
  const buildRuns = [];
  for (let b = 0; b < builds; b++) {
    // A stop somewhere else: the cubes go stale and are rebuilt in place, as after any move.
    e.setView({ ...pose, dist: pose.dist * (1 + nudge * (1 + (b % 2))) }, true);
    before = submits();
    const settleMs = [];
    const stepMs = [];
    let built = 0;
    let frames = 0;
    do {
      if (++frames > 900) throw new Error('cache never ready: ' + JSON.stringify(status()));
      const ms = await timedSample();
      if (status().built > built) stepMs.push(ms);
      else settleMs.push(ms);
      built = status().built;
    } while (status().phase !== 'ready');
    if (stepMs.length === 0) throw new Error('the nudge is inside the eye tolerance: nothing was rebuilt');
    const settle = median(settleMs);
    // Each sample() is one frame submit and one readback submit; the rest are build steps.
    buildRuns.push({
      stepMs: stepMs.map((ms) => ms - settle),
      frames,
      stepSubmits: submits() - before - 2 * frames,
    });
  }
  const stepMedians = buildRuns[0].stepMs.map((_ms, i) => median(buildRuns.map((run) => run.stepMs[i])));
  // The same raw statistic over direct frames: what the machine alone does to a worst frame.
  e.setRender({ fieldCache: false });
  await e.sample();
  const directSpikes = [];
  for (let b = 0; b < builds; b++) {
    const ms = [];
    for (let i = 0; i < buildRuns[0].frames; i++) ms.push(await timedSample());
    directSpikes.push(Math.max(...ms) - median(ms));
  }
  window.requestAnimationFrame = realRaf;
  if (parked) realRaf(parked);

  e.setRender({ fieldCache: false });
  e.step();
  const directLast = await frameMs(still);
  return {
    direct, directLast, movingOff, movingOn, movingBuilt, hit, look: lookMs, lookStayedReady,
    stepMean: stepMedians.reduce((a, b) => a + b, 0) / stepMedians.length,
    stepWorst: Math.max(...stepMedians),
    stepWorstRaw: median(buildRuns.map((run) => Math.max(...run.stepMs))),
    directSpike: median(directSpikes),
    buildSteps: stepMedians.length,
    buildReadyFrames: buildRuns[0].frames,
    stepSubmits: buildRuns[0].stepSubmits,
    submitsHit, cacheBytes,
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
  const raw: Omit<
    FieldCachePerfRow,
    'pose' | 'buildMean' | 'buildWorst' | 'buildWorstRaw' | 'directWorstRaw' | 'submitsBuild'
  > & {
    readonly stepMean: number;
    readonly stepWorst: number;
    readonly stepWorstRaw: number;
    readonly directSpike: number;
    readonly stepSubmits: number;
  } = await page.evaluate(
    `(${CACHE_BODY})(${JSON.stringify({ pose, lookPoses, base, turn: TURN_PER_FRAME, builds: BUILDS, nudge: NUDGE })})`,
  );
  const { stepMean, stepWorst, stepWorstRaw, directSpike, stepSubmits, ...row } = raw;
  return {
    pose: name,
    ...row,
    buildMean: row.direct + stepMean,
    buildWorst: row.direct + stepWorst,
    buildWorstRaw: row.direct + stepWorstRaw,
    directWorstRaw: row.direct + directSpike,
    submitsBuild: 1 + stepSubmits / Math.max(1, row.buildSteps),
  };
}
