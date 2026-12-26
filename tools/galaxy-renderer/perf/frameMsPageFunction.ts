const REPETITIONS = 5;
const TIMED_FRAMES = 40;
const SETTLE_STEPS = 200;
/** Engine time per settle step: one 60 Hz frame. */
const SETTLE_STEP_MS = 16;

/**
 * Page function (source text, see `callInPage`): ms per frame at `pose` under
 * `render` once settled at rest, one figure per repetition. A repetition is TIMED_FRAMES + 1 steps
 * and a readback, less one step and a readback, over TIMED_FRAMES: the readback
 * that makes the GPU finish is not counted.
 */
export const FRAME_MS_PAGE_FUNCTION = `async ({ pose, render }) => {
  const engine = window.__probeEngine;
  engine.setAutoRotate(false);
  engine.setRender(render);
  engine.setView(pose, true);
  for (let step = 0; step < ${SETTLE_STEPS}; step++) {
    engine.step(performance.now() + step * ${SETTLE_STEP_MS});
  }
  await engine.sample();
  const frameMs = [];
  for (let repetition = 0; repetition < ${REPETITIONS}; repetition++) {
    let start = performance.now();
    engine.step();
    await engine.sample();
    const stepAndReadbackMs = performance.now() - start;
    start = performance.now();
    for (let step = 0; step < ${TIMED_FRAMES} + 1; step++) engine.step();
    await engine.sample();
    frameMs.push((performance.now() - start - stepAndReadbackMs) / ${TIMED_FRAMES});
  }
  return frameMs;
}`;
