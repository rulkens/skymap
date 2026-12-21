/**
 * The `@location` inputs of each `@vertex` entry point of a linked shader: name, location and WGSL
 * type, whether the entry takes them as parameters or through a struct parameter. Builtins are
 * skipped. `weslStaticPlugin` emits the result per shader; `vertexLayoutOf` turns it into a
 * `GPUVertexBufferLayout`. Reads the linked text with regexes, like `weslBindings`.
 */
import type { WeslVertexInputs } from '../../../packages/shared/src/@types/rendering/pipelines/WeslVertexInputs';

const COMMENTS = /\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const LOCATION = /@location\(\s*(\d+)\s*\)/;
const VEC_SHORTHAND = /^vec([234])([fiu])$/;
const SHORTHAND_SCALAR = { f: 'f32', i: 'i32', u: 'u32' } as const;

/** `vec3f` → `vec3<f32>`, and whitespace out, so one spelling reaches the format table. */
function normalise(type: string): string {
  const compact = type.replace(/\s+/g, '');
  const short = VEC_SHORTHAND.exec(compact);
  return short ? `vec${short[1]}<${SHORTHAND_SCALAR[short[2] as 'f' | 'i' | 'u']}>` : compact;
}

/** The text between the parenthesis that opens at `open` and its match. */
function balanced(code: string, open: number): string {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === '(' || code[i] === '{') depth++;
    else if (code[i] === ')' || code[i] === '}') {
      if (--depth === 0) return code.slice(open + 1, i);
    }
  }
  throw new Error('weslVertexInputs: unbalanced brackets');
}

/** Top-level commas only: `vec3<f32>` and `@location(0)` carry none, but a struct body would. */
function splitParams(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    if ('(<{['.includes(list[i]!)) depth++;
    else if (')>}]'.includes(list[i]!)) depth--;
    else if (list[i] === ',' && depth === 0) {
      out.push(list.slice(start, i));
      start = i + 1;
    }
  }
  out.push(list.slice(start));
  return out.map((p) => p.trim()).filter((p) => p.length > 0);
}

/** `@location(n) name: type` members of a struct or a parameter list. */
function locatedMembers(
  members: readonly string[],
): { name: string; location: number; type: string }[] {
  const out: { name: string; location: number; type: string }[] = [];
  for (const member of members) {
    const location = LOCATION.exec(member);
    const named = /(\w+)\s*:\s*(.+)$/s.exec(member.replace(/@\w+\s*(\([^)]*\))?/g, ''));
    if (location && named) {
      out.push({ name: named[1]!, location: Number(location[1]), type: normalise(named[2]!) });
    }
  }
  return out;
}

export function weslVertexInputs(wgsl: string): WeslVertexInputs {
  const code = wgsl.replace(COMMENTS, '');
  const entries: Record<string, Record<string, { location: number; type: string }>> = {};
  for (const match of code.matchAll(/@vertex\s+fn\s+(\w+)\s*\(/g)) {
    const params = splitParams(balanced(code, match.index! + match[0].length - 1));
    const inputs = params.flatMap((param) => {
      if (/@builtin\(/.test(param)) return [];
      if (LOCATION.test(param)) return locatedMembers([param]);
      const struct = /:\s*(\w+)\s*$/.exec(param)?.[1];
      const body = struct ? new RegExp(`struct\\s+${struct}\\s*\\{`).exec(code) : null;
      if (!body) return [];
      return locatedMembers(splitParams(balanced(code, body.index + body[0].length - 1)));
    });
    inputs.sort((a, b) => a.location - b.location);
    entries[match[1]!] = Object.fromEntries(
      inputs.map(({ name, location, type }) => [name, { location, type }]),
    );
  }
  return entries;
}
