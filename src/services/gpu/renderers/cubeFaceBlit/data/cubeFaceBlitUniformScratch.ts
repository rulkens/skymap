import BLIT from '../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';

// Written and copied to the GPU inside one `drawCubeFaceBlit` call, so every renderer instance
// can share it.
export const CUBE_FACE_BLIT_UNIFORM_SCRATCH = new Float32Array(
  BLIT.structs.BlitUniforms.uniform.size / 4,
);
