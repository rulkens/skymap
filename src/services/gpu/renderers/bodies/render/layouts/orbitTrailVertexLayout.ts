import { ORBIT_TRAIL_INSTANCE_STRIDE } from '../../data/orbitTrailInstanceStride.constants';

/**
 * Per-instance attributes at `@location`s 1..12; there is no `@location(0)` because `vsRibbon`
 * generates its geometry from `@builtin(vertex_index)`. Offsets must match `orbitTrail/io.wesl`'s
 * `OrbitInstance` (pinned by orbitTrailConstants.parity.test.ts).
 */
export const ORBIT_TRAIL_VERTEX_LAYOUT: readonly GPUVertexBufferLayout[] = [
  {
    arrayStride: ORBIT_TRAIL_INSTANCE_STRIDE,
    stepMode: 'instance',
    attributes: [
      { shaderLocation: 1, offset: 0, format: 'float32x4' }, // Ginv column 0 (.xyz + pad)
      { shaderLocation: 2, offset: 16, format: 'float32x4' }, // Ginv column 1
      { shaderLocation: 3, offset: 32, format: 'float32x4' }, // Ginv column 2
      { shaderLocation: 4, offset: 48, format: 'float32x4' }, // color.rgb + eccentricity
      { shaderLocation: 5, offset: 64, format: 'float32x4' }, // meanAnomalyRad + fadeAlpha + viewportPx
      { shaderLocation: 6, offset: 80, format: 'float32x4' }, // clip basis centre Cc
      { shaderLocation: 7, offset: 96, format: 'float32x4' }, // clip basis semi-major Ac
      { shaderLocation: 8, offset: 112, format: 'float32x4' }, // clip basis semi-minor Bc
      { shaderLocation: 9, offset: 128, format: 'float32x2' }, // visible arc eStart, eSpan
      { shaderLocation: 10, offset: 136, format: 'float32x4' }, // eye-relative ellipse centre (km)
      { shaderLocation: 11, offset: 152, format: 'float32x4' }, // eye-relative semi-major A (km)
      { shaderLocation: 12, offset: 168, format: 'float32x4' }, // eye-relative semi-minor B (km)
    ],
  },
];
