// Once per draw, never per field (that would fade the fields drawn before it). Single site too.
export const VOLUME_DECAY_BLEND: GPUBlendComponent = {
  srcFactor: 'zero',
  dstFactor: 'one-minus-constant',
  operation: 'add',
};
