import type { GrowableBuffer } from '../../../../../@types/rendering/resources/GrowableBuffer';

/**
 * One point-pick call's GPU bytes within a submit: its camera block and its instance records. A
 * call of its own, because a regrown shared buffer would drop the earlier calls' recorded bytes.
 */
export type BodyPickPointCall = {
  readonly uniforms: GPUBuffer;
  readonly instances: GrowableBuffer;
};
