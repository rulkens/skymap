/**
 * The WGSL struct layouts the atmosphere writes, read from the shaders that bind them: the
 * layout is computed from the same WGSL the GPU compiles, so a reordered field moves the
 * write with it.
 */
import TRANSMITTANCE from '../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';
import SKY_VIEW from '../../../../services/gpu/shaders/atmosphere/skyViewLut.wesl?static';
import SHELL_FRAGMENT from '../../../../services/gpu/shaders/atmosphere/shell/fragment.wesl?static';

export const SCATTERING_PARAMS_LAYOUT = TRANSMITTANCE.structs.ScatteringParams.uniform;
export const SKY_VIEW_PARAMS_LAYOUT = SKY_VIEW.structs.SkyViewParams.uniform;
export const ATMOSPHERE_UNIFORMS_LAYOUT = SHELL_FRAGMENT.structs.AtmosphereUniforms.uniform;
export const SHELL_DEPTH_FRAME_LAYOUT = SHELL_FRAGMENT.structs.ShellDepthFrame.uniform;
