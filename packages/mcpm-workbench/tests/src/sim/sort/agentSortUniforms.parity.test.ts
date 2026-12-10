/**
 * TS↔WESL parity: agentSort/io.wesl's `AgentSortUniforms` vs the bytes
 * `packAgentSortUniforms` writes. Offsets are derived from the WESL field list with WGSL's
 * alignment rules, so a reordered or retyped field fails here rather than as a silently
 * wrong sort on a GPU (pattern: mcpmUniforms.parity.test.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AGENT_SORT_BRICK } from '../../../../src/sim/sort/agentSortBrick.constant';
import { packAgentSortUniforms } from '../../../../src/sim/sort/packAgentSortUniforms';

// WGSL's size and alignment for the types this struct may use.
const LAYOUT: Record<string, { readonly size: number; readonly align: number }> = {
  u32: { size: 4, align: 4 },
  'vec3<u32>': { size: 12, align: 16 },
};

function fieldOffsets(text: string): { offsets: Map<string, number>; size: number } {
  const body = /struct\s+AgentSortUniforms\s*{([^}]*)}/s.exec(text)?.[1];
  if (body === undefined) throw new Error('struct AgentSortUniforms not found');
  const offsets = new Map<string, number>();
  let offset = 0;
  let structAlign = 4;
  for (const [, name, type] of body.matchAll(/(\w+)\s*:\s*([\w<>]+)\s*,/g)) {
    const layout = LAYOUT[type!];
    if (layout === undefined) throw new Error(`AgentSortUniforms.${name}: unhandled type ${type}`);
    offset = Math.ceil(offset / layout.align) * layout.align;
    offsets.set(name!, offset);
    offset += layout.size;
    structAlign = Math.max(structAlign, layout.align);
  }
  return { offsets, size: Math.ceil(offset / structAlign) * structAlign };
}

describe('AgentSortUniforms TS↔WESL parity (agentSort/io.wesl ↔ packAgentSortUniforms.ts)', () => {
  const text = readFileSync(
    join(process.cwd(), 'src/services/gpu/shaders/mcpm/agentSort/io.wesl'),
    'utf-8',
  );
  const { offsets, size } = fieldOffsets(text);
  const bytes = packAgentSortUniforms([11, 12, 13], 21, 31);
  const words = new Uint32Array(bytes);
  const at = (name: string, count: number): number[] => {
    const offset = offsets.get(name);
    if (offset === undefined) throw new Error(`AgentSortUniforms has no field ${name}`);
    return [...words.subarray(offset / 4, offset / 4 + count)];
  };

  it('writes the struct size', () => {
    expect(bytes.byteLength).toBe(size);
  });

  it('writes each field at its WGSL offset', () => {
    expect(at('bricksPerAxis', 3)).toEqual([11, 12, 13]);
    expect(at('nData', 1)).toEqual([21]);
    expect(at('brickDims', 3)).toEqual(AGENT_SORT_BRICK);
    expect(at('nRun', 1)).toEqual([31]);
    expect([...offsets.keys()]).toEqual(['bricksPerAxis', 'nData', 'brickDims', 'nRun']);
  });
});
