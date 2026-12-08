import { SETTLED_ENGINE_PAGE_FUNCTION } from './settledEnginePageFunction';

const COUNTED_FRAMES = 40;
/** Azimuth the orbiting camera advances per frame, radians. */
const ORBIT_STEP_RAD = 0.01;

/**
 * Page function (source text, see `callInPage`): a `FieldPerfGpuCalls` at
 * `pose` under `render`, read from the `window.__gpuCounts` that
 * `GPU_COUNT_INIT_SCRIPT` fills.
 */
export const GPU_CALLS_PAGE_FUNCTION = `async ({ pose, render }) => {
  const engine = await (${SETTLED_ENGINE_PAGE_FUNCTION})(pose, render);
  const callsPerFrame = async (orbiting) => {
    for (const key of Object.keys(window.__gpuCounts)) delete window.__gpuCounts[key];
    for (let frame = 0; frame < ${COUNTED_FRAMES}; frame++) {
      if (orbiting) engine.setView({ az: pose.az + (frame + 1) * ${ORBIT_STEP_RAD} });
      engine.step();
    }
    const perFrame = {};
    for (const [key, calls] of Object.entries(window.__gpuCounts)) {
      perFrame[key] = calls / ${COUNTED_FRAMES};
    }
    await engine.sample(); // after the read: the readback's own submits are not frames
    return perFrame;
  };
  return { rest: await callsPerFrame(false), moving: await callsPerFrame(true) };
}`;
