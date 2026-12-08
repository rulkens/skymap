import { SETTLED_ENGINE_PAGE_FUNCTION } from './settledEnginePageFunction';

const REPETITIONS = 5;
const TIMED_FRAMES = 40;

/**
 * Page function (source text, see `callInPage`): ms per frame at `pose` under
 * `render`, one figure per repetition. A repetition is TIMED_FRAMES + 1 steps
 * and a readback, less one step and a readback, over TIMED_FRAMES: the readback
 * that makes the GPU finish is not counted.
 */
export const FRAME_MS_PAGE_FUNCTION = `async ({ pose, render }) => {
  const engine = await (${SETTLED_ENGINE_PAGE_FUNCTION})(pose, render);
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
