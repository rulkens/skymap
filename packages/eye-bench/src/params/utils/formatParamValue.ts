import type { SliderParam } from '../../../@types/params/SliderParam';
import type { ValueParam } from '../../../@types/params/ValueParam';

/** A row's number for display: its decimals and unit, or a dash for a measurement not yet read. */
export function formatParamValue(param: SliderParam | ValueParam, value: number | null): string {
  if (value === null) return '—';
  const unit = param.unit === '' ? '' : ` ${param.unit}`;
  return `${value.toFixed(param.decimals)}${unit}`;
}
