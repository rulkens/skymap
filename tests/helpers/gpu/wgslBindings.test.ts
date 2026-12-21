import { describe, expect, it } from 'vitest';
import { reachableCode, wgslBindings } from './wgslBindings';

describe('wgslBindings', () => {
  it('reads every resource kind, attributes reordered and on separate lines', () => {
    const code = `
      // @group(9) @binding(9) var<uniform> commented: vec4f;
      @binding(0) @group(1)
      var<storage, read_write> a: array<u32>;
      @group(1) @binding(1) var<storage> b: array<f32>;
      @group(1) @binding(2) var<uniform> c: vec4f;
      @group(2) @binding(0) var t: texture_2d_array<u32>;
      @group(2) @binding(1) var d: texture_depth_multisampled_2d;
      @group(2) @binding(2) var s: texture_storage_3d<rgba16float, read_write>;
      @group(2) @binding(3) var sm: sampler_comparison;
      @group(2) @binding(4) var cube: texture_cube<f32>;
      fn f() { a[0] = 1u; _ = d; }
    `;
    const by = Object.fromEntries(wgslBindings(code).map((x) => [x.name, x]));
    expect(Object.keys(by)).toEqual(['a', 'b', 'c', 't', 'd', 's', 'sm', 'cube']);
    expect(by.a).toMatchObject({ group: 1, binding: 0, kind: 'storage' });
    expect(by.b).toMatchObject({ kind: 'read-only-storage' });
    expect(by.c).toMatchObject({ kind: 'uniform' });
    expect(by.t).toMatchObject({ kind: 'texture', viewDimension: '2d-array', sampleType: 'u32' });
    expect(by.d).toMatchObject({ sampleType: 'depth', multisampled: true });
    expect(by.s).toMatchObject({
      kind: 'storageTexture',
      viewDimension: '3d',
      format: 'rgba16float',
      access: 'read-write',
    });
    expect(by.sm).toMatchObject({ kind: 'sampler', comparison: true });
    expect(by.cube).toMatchObject({ viewDimension: 'cube', multisampled: false });
  });

  it('reachableCode follows calls from the entry point and skips other entry points', () => {
    const code = `
      fn leaf() { _ = shared; }
      fn mid() { leaf(); }
      @compute @workgroup_size(1) fn a() { if (true) { mid(); } }
      @compute @workgroup_size(1) fn b() { _ = other; }
    `;
    const names = (entry?: string) => reachableCode(code, 'compute', entry);
    expect(names('a')).toMatch(/shared/);
    expect(names('a')).not.toMatch(/other/);
    expect(names()).toMatch(/shared/);
    expect(names('b')).toMatch(/other/);
  });
});
