import { COMPUTE_KEY_PREFIX } from './computeKeyPrefix';

/**
 * Page init script (source text, see `callInPage`): wraps the WebGPU entry
 * points before the engine boots, so the driver counts work without a debug
 * counter in production code. `window.__gpuCounts` maps the keys of
 * `GpuCallsPerFrame` to a running count.
 */
export const GPU_COUNT_INIT_SCRIPT = `(() => {
  const counts = (window.__gpuCounts = {});
  const bump = (key) => { counts[key] = (counts[key] ?? 0) + 1; };
  const wrap = (prototype, method, keyOf) => {
    const original = prototype[method];
    prototype[method] = function (argument, ...rest) {
      bump(keyOf(argument));
      return original.call(this, argument, ...rest);
    };
  };
  const labelOf = (descriptor) => descriptor?.label ?? '(unlabelled)';
  wrap(GPUQueue.prototype, 'submit', () => 'submit');
  wrap(GPUCommandEncoder.prototype, 'beginComputePass', (descriptor) => '${COMPUTE_KEY_PREFIX}' + labelOf(descriptor));
  wrap(GPUCommandEncoder.prototype, 'beginRenderPass', (descriptor) => 'render:' + labelOf(descriptor));
})()`;
