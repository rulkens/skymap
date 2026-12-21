/**
 * wgslBindings: the resource declarations (`@group(g) @binding(b) var…`) of a
 * linked WGSL module, for the fake device's layout check. A narrow reader, not
 * a parser: the linked output declares each binding on one statement, with
 * the two attributes in either order and possibly on separate lines.
 */

export type WgslBinding = {
  readonly group: number;
  readonly binding: number;
  readonly name: string;
  /** The bind group layout entry kind this declaration requires. */
  readonly kind:
    | 'uniform'
    | 'read-only-storage'
    | 'storage'
    | 'texture'
    | 'storageTexture'
    | 'sampler';
  /** Texture and sampler detail; undefined for buffers. */
  readonly viewDimension?: GPUTextureViewDimension;
  readonly multisampled?: boolean;
  /** `depth` for texture_depth_*, else the scalar of `texture_*<T>`. */
  readonly sampleType?: 'depth' | 'f32' | 'i32' | 'u32';
  readonly format?: string;
  readonly access?: GPUStorageTextureAccess;
  readonly comparison?: boolean;
};

const DECL =
  /((?:@(?:group|binding)\s*\(\s*\d+\s*\)\s*){2})var\s*(?:<([^>]*)>)?\s*(\w+)\s*:\s*([^;]+);/g;

const DIMENSIONS: Record<string, GPUTextureViewDimension> = {
  '1d': '1d',
  '2d': '2d',
  '2d_array': '2d-array',
  '3d': '3d',
  cube: 'cube',
  cube_array: 'cube-array',
};
const ACCESS: Record<string, GPUStorageTextureAccess> = {
  write: 'write-only',
  read: 'read-only',
  read_write: 'read-write',
};

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function typeDetail(type: string): (Partial<WgslBinding> & Pick<WgslBinding, 'kind'>) | null {
  const t = type.replace(/\s+/g, '');
  if (t === 'sampler') return { kind: 'sampler', comparison: false };
  if (t === 'sampler_comparison') return { kind: 'sampler', comparison: true };
  const storage = /^texture_storage_(\w+?)<(\w+),(\w+)>$/.exec(t);
  if (storage)
    return {
      kind: 'storageTexture',
      viewDimension: DIMENSIONS[storage[1]!],
      format: storage[2],
      access: ACCESS[storage[3]!],
    };
  const depth = /^texture_depth_(multisampled_)?(\w+)$/.exec(t);
  if (depth)
    return {
      kind: 'texture',
      viewDimension: DIMENSIONS[depth[2]!],
      multisampled: depth[1] !== undefined,
      sampleType: 'depth',
    };
  const tex = /^texture_(multisampled_)?(\w+?)<(f32|i32|u32)>$/.exec(t);
  if (tex)
    return {
      kind: 'texture',
      viewDimension: DIMENSIONS[tex[2]!],
      multisampled: tex[1] !== undefined,
      sampleType: tex[3] as 'f32' | 'i32' | 'u32',
    };
  return null; // texture_external, binding_array<…>: no kind check
}

export function wgslBindings(code: string): WgslBinding[] {
  const src = stripComments(code);
  const found: WgslBinding[] = [];
  for (const m of src.matchAll(DECL)) {
    const attrs = m[1]!;
    const space = (m[2] ?? '').replace(/\s+/g, '');
    const name = m[3]!;
    const type = m[4]!;
    const detail: ReturnType<typeof typeDetail> =
      space === 'uniform'
        ? { kind: 'uniform' }
        : space.startsWith('storage')
          ? { kind: space.includes('read_write') ? 'storage' : 'read-only-storage' }
          : typeDetail(type);
    if (!detail) continue;
    found.push({
      group: Number(/@group\s*\(\s*(\d+)/.exec(attrs)![1]),
      binding: Number(/@binding\s*\(\s*(\d+)/.exec(attrs)![1]),
      name,
      ...detail,
    });
  }
  return found;
}

/**
 * The source of every function reachable from the entry point `@stage fn name`
 * (`entryPoint` absent: the module's single one), calls followed transitively.
 */
export function reachableCode(
  code: string,
  stage: 'vertex' | 'fragment' | 'compute',
  entryPoint?: string,
): string {
  const src = stripComments(code);
  const bodies = new Map<string, string>();
  for (const m of src.matchAll(/\bfn\s+(\w+)/g)) {
    const open = src.indexOf('{', m.index);
    let depth = 0;
    let end = open;
    do {
      depth += src[end] === '{' ? 1 : src[end] === '}' ? -1 : 0;
    } while (depth > 0 && ++end < src.length);
    bodies.set(m[1]!, src.slice(m.index, end + 1));
  }
  const entry = entryPoint ?? new RegExp(`@${stage}\\b[^{;]*?\\bfn\\s+(\\w+)`).exec(src)?.[1];
  const seen = new Set<string>();
  const todo = entry ? [entry] : [];
  for (let name = todo.pop(); name !== undefined; name = todo.pop()) {
    if (seen.has(name) || !bodies.has(name)) continue;
    seen.add(name);
    for (const other of bodies.keys())
      if (new RegExp(`\\b${other}\\b`).test(bodies.get(name)!)) todo.push(other);
  }
  return [...seen].map((n) => bodies.get(n)).join('\n');
}
