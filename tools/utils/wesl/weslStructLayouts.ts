/**
 * The one implementation of WGSL struct layout (alignment, size, array stride) for both address
 * spaces. `weslStaticPlugin` emits its result per shader; tests and parity checks reuse it through
 * `weslStructLayout`. Anything it cannot lay out (runtime-sized arrays, f16, array counts that are not a literal or a literal `const`) is
 * left out of the result, so a missing struct is a compile error at its use, never a wrong offset.
 */
import type { FieldLayout } from '../../../packages/shared/src/@types/rendering/pipelines/FieldLayout';
import type { LaidType } from '../../@types/wesl/LaidType';
import type { WeslAddressSpace } from '../../@types/wesl/WeslAddressSpace';
import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';

const roundUp = (value: number, align: number): number => Math.ceil(value / align) * align;

/** Opaque stand-in for a struct the source only imports (a test reading one unlinked file). */
const IMPORTED: Record<string, StructLayout> = {
  CameraUniforms: { size: 80, align: 16, fields: {} },
};

/** Split on commas outside `<…>`, so `array<vec4<f32>, 4>` stays one field. */
function topLevelFields(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '<') depth++;
    else if (c === '>') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

const SCALARS = { f: 'f32', i: 'i32', u: 'u32' } as const;
const dim = (digit: string): 2 | 3 | 4 => Number(digit) as 2 | 3 | 4;

function layoutType(
  type: string,
  space: WeslAddressSpace,
  declared: Map<string, string>,
  stack: string[],
): LaidType {
  const scalar = /^(f32|i32|u32)$/.exec(type);
  if (scalar) {
    const s = scalar[1] as 'f32' | 'i32' | 'u32';
    return { align: 4, layout: { kind: 'scalar', scalar: s, offset: 0, type, size: 4 } };
  }
  const vec = /^vec([234])(?:<(f32|i32|u32)>|([fiu]))$/.exec(type);
  if (vec) {
    const lanes = dim(vec[1]!);
    const s = vec[2] ?? SCALARS[vec[3] as 'f' | 'i' | 'u'];
    const align = lanes === 2 ? 8 : 16;
    return {
      align,
      layout: { kind: 'vec', scalar: s as 'f32', lanes, offset: 0, type, size: lanes * 4 },
    };
  }
  const mat = /^mat([234])x([234])(?:<f32>|f)$/.exec(type);
  if (mat) {
    const cols = dim(mat[1]!);
    const rows = dim(mat[2]!);
    const colStride = rows === 2 ? 8 : 16;
    return {
      align: colStride,
      layout: { kind: 'mat', cols, rows, colStride, offset: 0, type, size: cols * colStride },
    };
  }
  const array = /^array<(.+),\s*(\d+)>$/s.exec(type);
  if (array) {
    const element = layoutType(array[1]!.trim(), space, declared, stack);
    const align = space === 'uniform' ? roundUp(element.align, 16) : element.align;
    const stride = roundUp(element.layout.size, align);
    const count = Number(array[2]);
    return {
      align,
      layout: {
        kind: 'array',
        count,
        stride,
        element: element.layout,
        offset: 0,
        type,
        size: count * stride,
      },
    };
  }
  const imported = IMPORTED[type];
  if (!declared.has(type) && imported) {
    return {
      align: imported.align,
      layout: { kind: 'struct', fields: {}, offset: 0, type, size: imported.size },
    };
  }
  const body = declared.get(type);
  if (body === undefined || stack.includes(type)) throw new Error(`cannot lay out '${type}'`);
  const struct = layoutStruct(type, body, space, declared, [...stack, type]);
  return {
    align: struct.align,
    layout: { kind: 'struct', fields: struct.fields, offset: 0, type, size: struct.size },
  };
}

function layoutStruct(
  name: string,
  body: string,
  space: WeslAddressSpace,
  declared: Map<string, string>,
  stack: string[],
): StructLayout {
  const fields: Record<string, FieldLayout> = {};
  let cursor = 0;
  let maxAlign = 4;
  for (const line of topLevelFields(body)) {
    const colon = line.indexOf(':');
    const fieldName = line
      .slice(0, colon)
      .trim()
      .replace(/^(?:@\w+(?:\([^)]*\))?\s*)+/, '');
    const type = line.slice(colon + 1).trim();
    if (colon < 0 || !fieldName || !type) throw new Error(`unparsable ${name} field: '${line}'`);
    const laid = layoutType(type, space, declared, stack);
    const offset = roundUp(cursor, laid.align);
    fields[fieldName] = { ...laid.layout, offset };
    cursor = offset + laid.layout.size;
    maxAlign = Math.max(maxAlign, laid.align);
  }
  const align = space === 'uniform' ? roundUp(maxAlign, 16) : maxAlign;
  return { size: roundUp(cursor, align), align, fields };
}

/** Every struct of `source` that can be laid out, for each address space. */
export function weslStructLayouts(
  source: string,
): Record<string, Record<WeslAddressSpace, StructLayout>> {
  // Comments go first, per physical line: doc comments may hold commas or braces.
  const uncommented = source.replace(/\/\/.*$/gm, '');
  // An array count named by a literal `const N: u32 = 16u;` is that literal.
  const counts = new Map<string, string>();
  for (const match of uncommented.matchAll(/\bconst\s+(\w+)\s*:\s*[iu]32\s*=\s*(\d+)[iu]?\s*;/g))
    counts.set(match[1]!, match[2]!);
  const code = uncommented.replace(/,\s*([A-Za-z_]\w*)\s*>/g, (whole, id: string) =>
    counts.has(id) ? `, ${counts.get(id)}>` : whole,
  );
  const declared = new Map<string, string>();
  for (const match of code.matchAll(/struct\s+(\w+)\s*\{([^}]*)\}/g))
    declared.set(match[1]!, match[2]!);
  const out: Record<string, Record<WeslAddressSpace, StructLayout>> = {};
  for (const [name, body] of declared) {
    try {
      out[name] = {
        uniform: layoutStruct(name, body, 'uniform', declared, [name]),
        storage: layoutStruct(name, body, 'storage', declared, [name]),
      };
    } catch {
      // not representable: left out on purpose, see the header
    }
  }
  return out;
}
