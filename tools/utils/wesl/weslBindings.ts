import type { WeslBinding } from '../../../packages/shared/src/@types/rendering/pipelines/WeslBinding';
import type { WeslBindings } from '../../../packages/shared/src/@types/rendering/pipelines/WeslBindings';

// `GPUShaderStage` values, which do not exist in Node.
const STAGE = { vertex: 1, fragment: 2, compute: 4 } as const;

const VAR =
  /@group\(\s*(\d+)\s*\)\s*@binding\(\s*(\d+)\s*\)\s*var\s*(?:<\s*([^>]*?)\s*>)?\s*(\w+)\s*:\s*([^;]+);/g;
const COMMENTS = /\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

const VIEW_DIMENSIONS: Record<string, GPUTextureViewDimension> = {
  '1d': '1d',
  '2d': '2d',
  '2d_array': '2d-array',
  '3d': '3d',
  cube: 'cube',
  cube_array: 'cube-array',
};
const SAMPLE_TYPES = { f32: 'float', i32: 'sint', u32: 'uint' } as const;
const STORAGE_ACCESS = {
  write: 'write-only',
  read: 'read-only',
  read_write: 'read-write',
} as const;

/** `array<T, N>` / `array<T>` → `T`; anything else is its own element. */
function elementOf(type: string): string {
  const array = /^array\s*<(.*)>$/s.exec(type);
  if (!array) return type;
  let depth = 0;
  const inner = array[1]!;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '<') depth++;
    else if (inner[i] === '>') depth--;
    else if (inner[i] === ',' && depth === 0) return inner.slice(0, i).trim();
  }
  return inner.trim();
}

function rowOf(
  base: { binding: number; visibility: number; entries: Record<string, number> },
  space: string | undefined,
  type: string,
): WeslBinding | null {
  const words = (space ?? '').split(',').map((w) => w.trim());
  if (words[0] === 'uniform') return { ...base, kind: 'uniform', type: elementOf(type) };
  if (words[0] === 'storage') {
    return {
      ...base,
      kind: 'storage',
      type: elementOf(type),
      access: words[1] === 'read_write' ? 'read_write' : 'read',
    };
  }
  if (type === 'sampler') return { ...base, kind: 'sampler', type: 'filtering' };
  if (type === 'sampler_comparison') return { ...base, kind: 'sampler', type: 'comparison' };
  if (type === 'texture_external') return { ...base, kind: 'externalTexture' };
  const depth = /^texture_depth_(multisampled_)?(\w+)$/.exec(type);
  if (depth) {
    return {
      ...base,
      kind: 'texture',
      viewDimension: VIEW_DIMENSIONS[depth[2]!] ?? '2d',
      sampleType: 'depth',
      multisampled: depth[1] !== undefined,
    };
  }
  const storage = /^texture_storage_(\w+)\s*<\s*(\w+)\s*,\s*(\w+)\s*>$/.exec(type);
  if (storage) {
    return {
      ...base,
      kind: 'storageTexture',
      viewDimension: VIEW_DIMENSIONS[storage[1]!]!,
      format: storage[2] as GPUTextureFormat,
      access: STORAGE_ACCESS[storage[3] as keyof typeof STORAGE_ACCESS],
    };
  }
  const texture = /^texture_(multisampled_)?(\w+?)\s*<\s*(f32|i32|u32)\s*>$/.exec(type);
  if (texture) {
    return {
      ...base,
      kind: 'texture',
      viewDimension: VIEW_DIMENSIONS[texture[2]!]!,
      sampleType: SAMPLE_TYPES[texture[3] as keyof typeof SAMPLE_TYPES],
      multisampled: texture[1] !== undefined,
    };
  }
  return null;
}

/** The identifiers each function names, keyed by function, with the stage of its entry points. */
function functionsOf(code: string): Map<string, { stage: number; names: Set<string> }> {
  const fns = new Map<string, { stage: number; names: Set<string> }>();
  for (const match of code.matchAll(/\bfn\s+(\w+)/g)) {
    const at = match.index!;
    const before = code.slice(
      Math.max(code.lastIndexOf('}', at), code.lastIndexOf(';', at), 0),
      at,
    );
    const stage = /@(vertex|fragment|compute)\b/.exec(before)?.[1] as
      | keyof typeof STAGE
      | undefined;
    const open = code.indexOf('{', at);
    let depth = 0;
    let end = open;
    for (; end < code.length; end++) {
      if (code[end] === '{') depth++;
      else if (code[end] === '}' && --depth === 0) break;
    }
    fns.set(match[1]!, {
      stage: stage ? STAGE[stage] : 0,
      names: new Set(code.slice(open, end).match(/\b[A-Za-z_]\w*\b/g)),
    });
  }
  return fns;
}

/** The entry points whose call graph names `variable`, each with its stage. */
function reachOf(variable: string, fns: ReturnType<typeof functionsOf>): Record<string, number> {
  const reach: Record<string, number> = {};
  const all: Record<string, number> = {};
  for (const [name, fn] of fns) {
    if (fn.stage === 0) continue;
    all[name] = fn.stage;
    const visited = new Set<string>();
    const stack = [name];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      const body = fns.get(current)!;
      if (body.names.has(variable)) {
        reach[name] = fn.stage;
        break;
      }
      for (const callee of body.names) if (fns.has(callee)) stack.push(callee);
    }
  }
  return Object.keys(reach).length > 0 ? reach : all;
}

/**
 * The `@group @binding var` declarations of a linked shader, one row per variable (name, kind,
 * the type WGSL gives it), plus `visibility`: the stages whose entry points reach the variable
 * through the call graph, and `entries`: those entry points by name with their stage, so a layout
 * can be built for one entry. A variable no entry point uses (declared for a sibling entry, like
 * flow's `acc`) takes every entry point, so a layout built from it still covers it.
 * `weslStaticPlugin` emits the result per shader; `bindGroupLayoutOf` turns it into a layout.
 * Reads the linked text with regexes, like `weslStructLayouts`: `wesl` links but does not
 * expose a typed AST for this.
 */
export function weslBindings(wgsl: string): Record<number, Record<string, WeslBinding>> {
  const code = wgsl.replace(COMMENTS, '');
  const fns = functionsOf(code);
  const bindings: Record<number, Record<string, WeslBinding>> = {};
  for (const [, group, binding, space, name, type] of code.matchAll(VAR)) {
    const entries = reachOf(name!, fns);
    const visibility = Object.values(entries).reduce((all, stage) => all | stage, 0);
    const base = { binding: Number(binding), visibility, entries };
    const row = rowOf(base, space, type!.trim());
    if (!row) throw new Error(`weslBindings: unsupported binding type '${type}' for '${name}'`);
    (bindings[Number(group)] ??= {})[name!] = row;
  }
  return bindings satisfies WeslBindings;
}
