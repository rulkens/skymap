import { describe, expect, it } from 'vitest';
import { weslBindings } from '../../../../tools/utils/wesl/weslBindings';
import KEPLER from '../../../../src/services/gpu/shaders/asteroids/kepler/compute.wesl?static';
import EARTH_FRAGMENT from '../../../../src/services/gpu/shaders/bodies/earth/fragment.wesl?static';
import FLOW from '../../../../src/services/gpu/shaders/flow/compute.wesl?static';

const [VERTEX, FRAGMENT, COMPUTE] = [1, 2, 4];

describe('weslBindings kinds', () => {
  const rows = weslBindings(`
    @group(0) @binding(0) var<uniform> u: Params;
    @group(0) @binding(1) var<storage> ro: array<vec4<f32>>;
    @group(0) @binding(2) var<storage, read_write> rw: array<atomic<u32>, 4>;
    @group(0) @binding(3) var t: texture_2d<f32>;
    @group(0) @binding(4) var ti: texture_2d_array<i32>;
    @group(0) @binding(5) var tc: texture_cube<f32>;
    @group(0) @binding(6) var td: texture_depth_2d;
    @group(0) @binding(7) var tm: texture_multisampled_2d<f32>;
    @group(0) @binding(8) var st: texture_storage_2d<rgba8unorm, write>;
    @group(0) @binding(9) var s: sampler;
    @group(0) @binding(10) var sc: sampler_comparison;
    @group(0) @binding(11) var ext: texture_external;
    @group(1) @binding(0)
    var<uniform> other: Other; // @group(0) @binding(99) var<uniform> commented: Nope;
    @fragment fn fs() -> @location(0) vec4<f32> { return vec4<f32>(u.a, ro[0].x, rw[0], 0.0); }
  `);
  it('reads each WGSL type as its binding kind', () => {
    const g = rows[0]!;
    expect(g.u).toMatchObject({ binding: 0, kind: 'uniform', type: 'Params' });
    expect(g.ro).toMatchObject({ kind: 'storage', type: 'vec4<f32>', access: 'read' });
    expect(g.rw).toMatchObject({ kind: 'storage', type: 'atomic<u32>', access: 'read_write' });
    expect(g.t).toMatchObject({ kind: 'texture', viewDimension: '2d', sampleType: 'float' });
    expect(g.ti).toMatchObject({ viewDimension: '2d-array', sampleType: 'sint' });
    expect(g.tc).toMatchObject({ viewDimension: 'cube' });
    expect(g.td).toMatchObject({ sampleType: 'depth', viewDimension: '2d' });
    expect(g.tm).toMatchObject({ multisampled: true });
    expect(g.st).toMatchObject({
      kind: 'storageTexture',
      format: 'rgba8unorm',
      access: 'write-only',
    });
    expect(g.s).toMatchObject({ kind: 'sampler', type: 'filtering' });
    expect(g.sc).toMatchObject({ kind: 'sampler', type: 'comparison' });
    expect(g.ext).toMatchObject({ kind: 'externalTexture' });
  });
  it('groups by @group, reads a split attribute line, ignores comments', () => {
    expect(Object.keys(rows)).toEqual(['0', '1']);
    expect(rows[1]).toHaveProperty('other');
    expect(rows[0]).not.toHaveProperty('commented');
  });
});

describe('weslBindings visibility', () => {
  it('is the stages of the entry points that reach the variable, through helper calls', () => {
    const rows = weslBindings(`
      @group(0) @binding(0) var<uniform> a: A;
      @group(0) @binding(1) var<uniform> b: B;
      @group(0) @binding(2) var<uniform> c: C;
      fn helper() -> f32 { return b.x; }
      fn deeper() -> f32 { return helper(); }
      @vertex fn vs() -> @builtin(position) vec4<f32> { return vec4<f32>(a.x, deeper(), 0.0, 1.0); }
      @fragment fn fs() -> @location(0) vec4<f32> { return vec4<f32>(a.x, 0.0, 0.0, 1.0); }
    `)[0]!;
    expect(rows.a!.visibility).toBe(VERTEX | FRAGMENT);
    expect(rows.b!.visibility).toBe(VERTEX);
    // c is unused: it falls back to every entry point's stage
    expect(rows.c!.visibility).toBe(VERTEX | FRAGMENT);
    // c is unused: every entry point reaches it, so a layout for either entry still holds it
    expect(rows.c!.entries).toEqual({ vs: VERTEX, fs: FRAGMENT });
    expect(rows.b!.entries).toEqual({ vs: VERTEX });
  });
});

describe('weslBindings on linked shaders', () => {
  it('follows imports: earth fragment binds its sampler and six maps at the fragment stage', () => {
    const g = weslBindings(EARTH_FRAGMENT.code)[0]!;
    expect(Object.keys(g)).toEqual([
      'uniforms',
      'earthSampler',
      'earthTexture',
      'materialTexture',
      'nightTexture',
      'normalTexture',
      'cloudTexture',
      'horizonTexture',
    ]);
    expect(Object.values(g).every((row) => row.visibility === FRAGMENT)).toBe(true);
  });
  it('emits the same rows as the plugin', () => {
    expect(FLOW.bindings).toEqual(weslBindings(FLOW.code));
    expect(FLOW.bindings[0].acc).toMatchObject({ binding: 5, visibility: COMPUTE });
    expect(KEPLER.bindings[0].draws).toMatchObject({ kind: 'storage', access: 'read_write' });
  });
});
