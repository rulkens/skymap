import { describe, expect, it } from 'vitest';
import { weslVertexInputs } from '../../../../tools/utils/wesl/weslVertexInputs';

describe('weslVertexInputs', () => {
  it('reads @location parameters in location order and skips builtins', () => {
    const inputs = weslVertexInputs(`
      @vertex fn vs(
        @builtin(vertex_index) vid: u32,
        @location(1) color: vec3<f32>,
        @location(0) position : vec3f,
        @location(2) @interpolate(flat) id: u32,
      ) -> @builtin(position) vec4<f32> { return vec4<f32>(0.0); }
    `);
    expect(inputs).toEqual({
      vs: {
        position: { location: 0, type: 'vec3<f32>' },
        color: { location: 1, type: 'vec3<f32>' },
        id: { location: 2, type: 'u32' },
      },
    });
  });

  it('reads the @location members of a struct parameter, one entry per @vertex function', () => {
    const inputs = weslVertexInputs(`
      struct PerVertex { @location(0) corner: vec2<f32>, @location(1) a: vec4<f32>, @builtin(vertex_index) vid: u32 }
      @vertex fn vs(in: PerVertex) -> @builtin(position) vec4<f32> { return vec4<f32>(0.0); }
      @vertex fn vsFull(@builtin(vertex_index) vid: u32) -> @builtin(position) vec4<f32> { return vec4<f32>(0.0); }
      fn helper(@location(9) nope: f32) {}
    `);
    expect(inputs).toEqual({
      vs: {
        corner: { location: 0, type: 'vec2<f32>' },
        a: { location: 1, type: 'vec4<f32>' },
      },
      vsFull: {},
    });
  });

  it('ignores commented-out inputs', () => {
    const inputs = weslVertexInputs(`
      @vertex fn vs(
        // @location(3) dead: f32,
        @location(0) live: f32,
      ) -> @builtin(position) vec4<f32> { return vec4<f32>(0.0); }
    `);
    expect(Object.keys(inputs.vs!)).toEqual(['live']);
  });
});
