const SETTLE_STEPS = 200;
/** Engine time per settle step: one 60 Hz frame. */
const SETTLE_STEP_MS = 16;

/** Page function (source text, see `callInPage`): the probe engine, at rest at `pose` under `render`. */
export const SETTLED_ENGINE_PAGE_FUNCTION = `async (pose, render) => {
  const engine = window.__probeEngine;
  engine.setAutoRotate(false);
  engine.setRender(render);
  engine.setView(pose, true);
  for (let step = 0; step < ${SETTLE_STEPS}; step++) {
    engine.step(performance.now() + step * ${SETTLE_STEP_MS});
  }
  await engine.sample();
  return engine;
}`;
