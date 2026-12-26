import type { ShaderSource } from '../../../@types/rendering/pipelines/ShaderSource';

const keyOf = new WeakMap<object, string>();
const sourceId = new WeakMap<ShaderSource, number>();
const idOfCode = new Map<string, number>();

/**
 * A string equal for equal specs, however many times a spec function rebuilt them, so the
 * pipeline cache compiles each distinct pipeline once. A generic walk, with no field list to
 * keep in step with the spec types. A `ShaderSource` is keyed by an id interned from its code,
 * so a source rebuilt with the same code shares it and the WGSL is never hashed twice.
 */
export function specKey(spec: object): string {
  let key = keyOf.get(spec);
  if (key === undefined) keyOf.set(spec, (key = walk(spec)));
  return key;
}

function walk(value: unknown): string {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(walk).join(',')}]`;
  if (isShaderSource(value)) return `shader#${idOf(value)}:${JSON.stringify(value.label)}`;
  const fields = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${walk(v)}`);
  return `{${fields.join(',')}}`;
}

function isShaderSource(value: object): value is ShaderSource {
  const v = value as Record<string, unknown>;
  return typeof v.code === 'string' && typeof v.label === 'string' && Object.keys(v).length === 2;
}

function idOf(source: ShaderSource): number {
  let id = sourceId.get(source);
  if (id === undefined) {
    id = idOfCode.get(source.code);
    if (id === undefined) idOfCode.set(source.code, (id = idOfCode.size));
    sourceId.set(source, id);
  }
  return id;
}
