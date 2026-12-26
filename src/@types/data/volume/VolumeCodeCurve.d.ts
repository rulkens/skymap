/** How a pyramid's r8 codes map to raw values, `peak` = the sidecar's `levelMax[0]`.
 *  `log1p`: code = log1p(v) / log1p(peak), decode expm1(code · log1p(peak)). Logarithmic only when
 *  the peak is ≫ 1, as for the cosmic web.
 *  `cbrt`: code = cbrt(v / peak), decode peak · code³. Scale-free, and code 0 is v = 0. */
export type VolumeCodeCurve = 'log1p' | 'cbrt';
