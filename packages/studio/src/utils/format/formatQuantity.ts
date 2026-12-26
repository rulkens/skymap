import { formatNumber } from './formatNumber';

/** A number with its unit: a space before the unit except for degree units (`5.2°`, `1.4°/s`). */
export function formatQuantity(value: number, unit: string): string {
  return `${formatNumber(value)}${unit.startsWith('°') ? '' : ' '}${unit}`;
}
