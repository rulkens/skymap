import { describe, expect, it } from 'vitest';
import { weslBoundStructs } from '../../../../tools/utils/wesl/weslBoundStructs';
import { weslStructLayouts } from '../../../../tools/utils/wesl/weslStructLayouts';

const offsets = (source: string, name: string, space: 'uniform' | 'storage') => {
  const s = weslStructLayouts(source)[name]![space];
  return {
    size: s.size,
    align: s.align,
    at: Object.fromEntries(Object.entries(s.fields).map(([k, f]) => [k, f.offset])),
  };
};

describe('weslStructLayouts', () => {
  it('packs a scalar into the tail of a vec3 and rounds the size up', () => {
    const src = 'struct A { p: vec3<f32>, w: f32 }';
    for (const space of ['uniform', 'storage'] as const)
      expect(offsets(src, 'A', space)).toEqual({ size: 16, align: 16, at: { p: 0, w: 12 } });
  });

  it('pads a struct that ends in a vec3 to its 16-byte alignment', () => {
    expect(offsets('struct A { w: f32, p: vec3<f32> }', 'A', 'storage')).toEqual({
      size: 32,
      align: 16,
      at: { w: 0, p: 16 },
    });
  });

  it('pads each mat3x3 column to 16 bytes', () => {
    const src = 'struct M { a: f32, m: mat3x3<f32>, b: f32 }';
    expect(offsets(src, 'M', 'uniform')).toEqual({
      size: 80,
      align: 16,
      at: { a: 0, m: 16, b: 64 },
    });
    expect(weslStructLayouts(src).M!.uniform.fields.m).toMatchObject({
      kind: 'mat',
      colStride: 16,
      size: 48,
    });
  });

  it('aligns a vec2 to 8 and rounds a storage struct to its largest member alignment', () => {
    expect(offsets('struct A { a: f32, b: vec2<f32>, c: f32 }', 'A', 'storage')).toEqual({
      size: 24,
      align: 8,
      at: { a: 0, b: 8, c: 16 },
    });
    expect(offsets('struct A { a: f32, b: vec2<f32>, c: f32 }', 'A', 'uniform').size).toBe(32);
  });

  it('aligns a nested struct to 16 in uniform but to its own alignment in storage', () => {
    const src = 'struct In { a: f32 }\nstruct Out { x: f32, i: In, y: f32 }';
    expect(offsets(src, 'Out', 'uniform')).toEqual({
      size: 48,
      align: 16,
      at: { x: 0, i: 16, y: 32 },
    });
    expect(offsets(src, 'Out', 'storage')).toEqual({
      size: 12,
      align: 4,
      at: { x: 0, i: 4, y: 8 },
    });
  });

  it('resolves an array count named by a literal const', () => {
    const src = 'const N: u32 = 4u;\nstruct S { a: f32, v: array<vec4<f32>, N>, b: f32 }';
    expect(weslStructLayouts(src).S!.uniform.fields.v).toMatchObject({ count: 4, size: 64 });
  });

  it('strides arrays by 16 in uniform and by element alignment in storage', () => {
    const src =
      'struct In { a: f32 }\nstruct S { f: array<f32, 3>, v: array<vec4<f32>, 2>, n: array<In, 2> }';
    const u = weslStructLayouts(src).S!.uniform.fields;
    const s = weslStructLayouts(src).S!.storage.fields;
    expect(u.f).toMatchObject({ kind: 'array', stride: 16, size: 48 });
    expect(s.f).toMatchObject({ kind: 'array', stride: 4, size: 12 });
    expect(u.v).toMatchObject({ offset: 48, stride: 16 });
    expect(u.n).toMatchObject({ offset: 80, stride: 16 });
    expect(s.n).toMatchObject({ stride: 4 });
  });

  it('skips attributes and comments, and accepts the vecNf shorthand', () => {
    const src = 'struct A {\n  // a, b\n  @align(16) a: vec3f,\n  b: f32, // , }\n}';
    expect(offsets(src, 'A', 'uniform').at).toEqual({ a: 0, b: 12 });
  });

  it('leaves out a struct it cannot lay out rather than guessing', () => {
    expect(
      weslStructLayouts('struct R { a: f32, rest: array<f32> }\nstruct Ok { a: f32 }'),
    ).not.toHaveProperty('R');
    expect(weslStructLayouts('struct Ok { a: f32 }')).toHaveProperty('Ok');
  });
});

describe('weslBoundStructs', () => {
  it('keeps only structs bound as uniform or storage, each in the space it is bound in', () => {
    const src = [
      'struct Io { a: f32 }',
      'struct U { a: vec3<f32> }',
      'struct I { a: f32 }',
      '@group(0) @binding(0) var<uniform> u: U;',
      '@group(0) @binding(1) var<storage, read> inst: array<I>;',
    ].join('\n');
    const bound = weslBoundStructs(src);
    expect(Object.keys(bound).sort()).toEqual(['I', 'U']);
    expect(bound.U).toHaveProperty('uniform');
    expect(bound.U).not.toHaveProperty('storage');
    expect(bound.I).toHaveProperty('storage');
  });
});
