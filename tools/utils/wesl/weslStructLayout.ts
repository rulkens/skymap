/**
 * Lays out `struct <structName>` from WESL source text under WGSL's alignment rules, so a parity
 * test can check a CPU packer against the struct the shader actually declares. Lanes, kinds and mat3
 * column handling stay with each caller, derived from `type` and `offset`.
 */
import type { WeslFlatStructLayout } from '../../@types/wesl/WeslFlatStructLayout';
import { weslStructLayouts } from './weslStructLayouts';

export function weslStructLayout(
  source: string,
  structName: string,
  addressSpace: 'uniform' | 'storage',
): WeslFlatStructLayout {
  const struct = weslStructLayouts(source)[structName]?.[addressSpace];
  if (struct === undefined) throw new Error(`struct ${structName} not found or not laid out`);
  return {
    size: struct.size,
    fields: Object.entries(struct.fields).map(([name, f]) => ({
      name,
      type: f.type,
      offset: f.offset,
      size: f.size,
    })),
  };
}
