import { describe, expect, it } from 'vitest';
import earth from '../../../src/services/gpu/shaders/bodies/earth/vertex.wesl?static';
import { writeInstances } from '../../../src/utils/gpu/writeInstances';
import { writeUniforms } from '../../../src/utils/gpu/writeUniforms';
import { weslStructLayouts } from '../../../tools/utils/wesl/weslStructLayouts';
import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';

const SRC = `
struct Inner { u: u32, v: vec2<f32> }
struct U {
  a: f32,
  n: i32,
  p: vec3<f32>,
  m: mat3x3<f32>,
  inner: Inner,
  arr: array<vec4<f32>, 2>,
  _pad: f32,
}
struct P { pos: vec3<f32>, w: f32 }
struct Q { pos: vec3<f32> }
struct I { id: u32, k: f32, tint: vec3<f32> }`;
const layouts = weslStructLayouts(SRC);

type UValues = {
  a: number;
  n: number;
  p: readonly number[];
  m: readonly number[] | Float32Array;
  inner: { u: number; v: readonly number[] };
  arr: readonly (readonly number[])[];
};
const U = layouts.U!.uniform as StructLayout<UValues>;

describe('writeUniforms', () => {
  const target = new Float32Array(U.size / 4).fill(0);
  const bytes = new DataView(target.buffer);
  writeUniforms(U, target, {
    a: 1.5,
    n: -7,
    p: [1, 2, 3],
    m: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    inner: { u: 4000000000, v: [0.25, 0.5] },
    arr: [
      [10, 11, 12, 13],
      [14, 15, 16, 17],
    ],
  });

  it('lands each field at its layout offset, ints as ints', () => {
    const f = U.fields;
    expect(bytes.getFloat32(f.a!.offset, true)).toBe(1.5);
    expect(bytes.getInt32(f.n!.offset, true)).toBe(-7);
    expect([0, 1, 2].map((i) => bytes.getFloat32(f.p!.offset + 4 * i, true))).toEqual([1, 2, 3]);
    expect(bytes.getUint32(f.inner!.offset, true)).toBe(4000000000);
    expect(bytes.getFloat32(f.inner!.offset + 8, true)).toBe(0.25);
    expect(bytes.getFloat32(f.arr!.offset + 16 + 8, true)).toBe(16);
  });

  it('pads each mat3x3 column to 16 bytes and leaves the padding zero', () => {
    const at = U.fields.m!.offset / 4;
    expect(Array.from(target.slice(at, at + 12))).toEqual([1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0]);
    expect(target[U.fields._pad!.offset / 4]).toBe(0);
  });

  it('writes at a byte offset inside a larger buffer', () => {
    const ring = new Float32Array((U.size * 2) / 4);
    const values = {
      a: 9,
      n: 1,
      p: [1, 1, 1],
      m: new Float32Array(9),
      inner: { u: 1, v: [0, 0] },
      arr: [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    };
    writeUniforms(U, ring, values, U.size);
    expect([ring[0], ring[U.size / 4]]).toEqual([0, 9]);
  });

  it('types every field of a real shader struct (a missing one is a compile error)', () => {
    const layout = earth.structs.EarthSurfaceUniforms.uniform;
    expect(layout.size).toBe(144);
    // @ts-expect-error: horizonRect and the rest are missing
    expect(() => writeUniforms(layout, new Float32Array(36), { mvp: [] })).toThrow();
  });
});

describe('writeInstances', () => {
  it('lands each element at its stride, covering a vec3 + f32 and a lone vec3', () => {
    const P = layouts.P!.storage as StructLayout<{ pos: readonly number[]; w: number }>;
    const Q = layouts.Q!.storage as StructLayout<{ pos: readonly number[] }>;
    expect([P.size, Q.size]).toEqual([16, 16]);
    const out = new Float32Array(16);
    writeInstances(P, out, { pos: [1, 2, 3, 4, 5, 6], w: [7, 8] }, 2, 1);
    expect(Array.from(out)).toEqual([0, 0, 0, 0, 1, 2, 3, 7, 4, 5, 6, 8, 0, 0, 0, 0]);
    const out2 = new Float32Array(8);
    writeInstances(Q, out2, { pos: [1, 2, 3, 4, 5, 6] }, 2);
    expect(Array.from(out2)).toEqual([1, 2, 3, 0, 4, 5, 6, 0]);
  });

  it('writes ints as ints', () => {
    const I = layouts.I!.storage as StructLayout<{
      id: number;
      k: number;
      tint: readonly number[];
    }>;
    expect(I.size).toBe(32);
    const out = new Float32Array(16);
    writeInstances(
      I,
      out,
      { id: new Uint32Array([3000000000, 5]), k: [1, 2], tint: [1, 2, 3, 4, 5, 6] },
      2,
    );
    const view = new DataView(out.buffer);
    expect([view.getUint32(0, true), view.getUint32(32, true)]).toEqual([3000000000, 5]);
    expect([out[4], out[5], out[6]]).toEqual([1, 2, 3]);
    expect([out[12], out[13], out[14]]).toEqual([4, 5, 6]);
  });
});
