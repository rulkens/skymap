import type { FieldLayout } from '../../../@types/rendering/pipelines/FieldLayout';
import type { VertexLayout } from '../../../@types/rendering/pipelines/VertexLayout';
import type { VertexLayoutOptions } from '../../../@types/rendering/pipelines/VertexLayoutOptions';
import type { VertexShader } from '../../../@types/rendering/pipelines/VertexShader';
import { vertexFormatBytes } from './vertexFormatBytes';
import { vertexFormatOf } from './vertexFormatOf';

const SCALAR = { float32: 'f32', sint32: 'i32', uint32: 'u32' } as const;

/**
 * The struct view of one attribute, so `writeVertices` can reuse the struct writer. A format
 * narrower than 32 bits per lane (`unorm8x4`) is written as the u32 words it fills: the caller
 * packs them.
 */
function fieldOf(offset: number, format: GPUVertexFormat, type: string): FieldLayout {
  const bytes = vertexFormatBytes(format);
  const wide = SCALAR[format.replace(/x\d$/, '') as keyof typeof SCALAR];
  const scalar = wide ?? 'u32';
  const lanes = wide === undefined ? bytes / 4 : Number(/x(\d)$/.exec(format)?.[1] ?? 1);
  const base = { offset, type, size: bytes };
  return lanes === 1
    ? { ...base, kind: 'scalar', scalar }
    : { ...base, kind: 'vec', scalar, lanes: lanes as 2 | 3 | 4 };
}

/**
 * A vertex buffer read from the shader instead of written by hand: the entry point's `@location`
 * inputs (or the `fields` this buffer carries), formats from their WGSL types, offsets packed in
 * location order, the stride rounded up to 4. Pass the buffers of a pipeline in slot order.
 * Module-level consts only: `writeVertices` caches its staging on this object.
 */
export function vertexLayoutOf<
  const S extends VertexShader,
  const E extends keyof S['vertexInputs'] & string,
  const F extends keyof S['vertexInputs'][E] & string = keyof S['vertexInputs'][E] & string,
>(shader: S, entry: E, options: VertexLayoutOptions<NoInfer<F>>): VertexLayout<F> {
  const inputs = shader.vertexInputs[entry];
  if (inputs === undefined) throw new Error(`${shader.label}: no vertex entry point '${entry}'`);
  const names = (options.fields ?? Object.keys(inputs)) as readonly F[];
  const overrides = (options.overrides ?? {}) as Partial<Record<string, GPUVertexFormat>>;
  const attributes: GPUVertexAttribute[] = [];
  const fields: Record<string, FieldLayout> = {};
  let offset = 0;
  for (const name of [...names].sort((a, b) => inputs[a]!.location - inputs[b]!.location)) {
    const input = inputs[name];
    if (input === undefined) throw new Error(`${shader.label}: '${entry}' has no input '${name}'`);
    const format = overrides[name] ?? vertexFormatOf(input.type);
    attributes.push({ shaderLocation: input.location, offset, format });
    fields[name] = fieldOf(offset, format, input.type);
    offset += vertexFormatBytes(format);
  }
  const stride = Math.ceil(offset / 4) * 4;
  return Object.freeze({
    layout: { arrayStride: stride, stepMode: options.stepMode, attributes },
    fields: names,
    record: { size: stride, align: 4, fields },
  });
}
