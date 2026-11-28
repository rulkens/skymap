import type { EyeNerveSheathChart } from '../@types/EyeNerveSheathChart';

/** The chart as nerveSheathFragment.wesl's `override`s (WGSL overrides are scalars). */
export function nerveSheathChartConstants(chart: EyeNerveSheathChart): Record<string, number> {
  const [originX, originY, originZ] = chart.originMm;
  const [axisX, axisY, axisZ] = chart.axis;
  const [refX, refY, refZ] = chart.reference;
  const [vMin, vMax] = chart.vRangeMm;
  return {
    SHEATH_ORIGIN_X: originX,
    SHEATH_ORIGIN_Y: originY,
    SHEATH_ORIGIN_Z: originZ,
    SHEATH_AXIS_X: axisX,
    SHEATH_AXIS_Y: axisY,
    SHEATH_AXIS_Z: axisZ,
    SHEATH_REF_X: refX,
    SHEATH_REF_Y: refY,
    SHEATH_REF_Z: refZ,
    SHEATH_V_MIN: vMin,
    SHEATH_V_MAX: vMax,
    SHEATH_RELIEF_RANGE_MM: chart.reliefRangeMm,
    SHEATH_DRY_FROM_MM: chart.dryMm[0],
    SHEATH_DRY_TO_MM: chart.dryMm[1],
    // Blender's roughness is GGX alpha's square root; the shader's blur is alpha.
    DURA_BLUR: chart.duraRoughness * chart.duraRoughness,
  };
}
