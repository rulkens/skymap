import type { VolumeCodeCurve } from '../../../../@types/data/volume/VolumeCodeCurve';

// Cube root, not log1p: the dust peaks at 0.21 ZGR23/pc, where log1p is near linear and coded
// everything under 3.7e-4 as 0, which lost ~60% of the median sight line's τ_V. The march and
// dustColumnTau decode cube-root codes only, and refuse a sidecar that says otherwise.
export const DUST_CODE_CURVE = 'cbrt' satisfies VolumeCodeCurve;
