/**
 * Float32 slots per orbit-trail instance record: three `Ginv` columns (12) + colour + eccentricity
 * (4) + mean anomaly + fade + viewport (4) + three clip-basis vec4s (12) + the CPU-clipped visible
 * arc (2) + the eye-relative 3D basis the occlusion test rebuilds orbit points from (12) = 46.
 */
export const ORBIT_TRAIL_INSTANCE_FLOATS = 46;
