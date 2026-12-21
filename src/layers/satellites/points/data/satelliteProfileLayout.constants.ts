import VERTEX from '../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';

/** One row of the profile table (`SatelliteProfile`); `size` is the row stride of `array<SatelliteProfile, N>`. */
export const SATELLITE_PROFILE_LAYOUT = VERTEX.structs.SatelliteProfile.uniform;
