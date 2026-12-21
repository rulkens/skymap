/**
 * The structs a linked shader binds as a `var<uniform>` or `var<storage>` (an `array<Struct>`
 * binds its element), each laid out for the address space it is bound in. Unbound structs (stage
 * IO, helpers) stay out: a shader's `structs` ships in the client bundle, so it carries only what
 * a CPU writer can target.
 */
import type { WeslStructs } from '../../../packages/shared/src/@types/rendering/pipelines/WeslStructs';
import { weslStructLayouts } from './weslStructLayouts.ts';

const BINDING = /var\s*<\s*(uniform|storage)\s*(?:,\s*\w+\s*)?>\s*\w+\s*:\s*([^;]+);/g;

export function weslBoundStructs(wgsl: string): Record<string, WeslStructs> {
  const layouts = weslStructLayouts(wgsl);
  const bound: Record<string, WeslStructs> = {};
  for (const [, space, type] of wgsl.matchAll(BINDING)) {
    const element = /^array<\s*(\w+)/.exec(type!.trim())?.[1] ?? type!.trim();
    const layout = layouts[element]?.[space as 'uniform' | 'storage'];
    if (layout) bound[element] = { ...bound[element], [space!]: layout };
  }
  return bound;
}
