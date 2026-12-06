/**
 * Page init script (Playwright `addInitScript`, a string for the same reason as
 * MEASURE_BODY): wraps the WebGPU entry points before the engine boots so the
 * driver can count work without a debug counter in production code.
 * `window.__gpuCounts` maps `submit` and `compute:<label>` / `render:<label>` to
 * a count; a compute pass at rest means a keyed stage re-ran.
 */
export const GPU_COUNT_INIT_SCRIPT = `(() => {
  const counts = (window.__gpuCounts = {});
  const bump = (k) => { counts[k] = (counts[k] ?? 0) + 1; };
  const wrap = (proto, name, key) => {
    const orig = proto[name];
    proto[name] = function (arg, ...rest) {
      bump(key(arg));
      return orig.call(this, arg, ...rest);
    };
  };
  wrap(GPUQueue.prototype, 'submit', () => 'submit');
  wrap(GPUCommandEncoder.prototype, 'beginComputePass', (d) => 'compute:' + (d?.label ?? '(unlabelled)'));
  wrap(GPUCommandEncoder.prototype, 'beginRenderPass', (d) => 'render:' + (d?.label ?? '(unlabelled)'));
})()`;
