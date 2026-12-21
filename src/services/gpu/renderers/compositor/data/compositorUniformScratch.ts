import COMPOSITOR from '../../../shaders/compositor/fragment.wesl?static';

// Written and copied to the GPU inside one `drawComposite` call, so every renderer shares it.
export const COMPOSITOR_UNIFORM_SCRATCH = new Float32Array(
  COMPOSITOR.structs.CompositorUniforms.uniform.size / 4,
);
