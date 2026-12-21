// Vertex-input tables of tests' own, so a production shader gaining an attribute breaks nothing here.
export const INSTANCE_SHADER = {
  label: 'fixture/instances',
  vertexInputs: {
    vs: {
      position: { location: 0, type: 'vec3<f32>' },
      color: { location: 1, type: 'vec3<f32>' },
      brightness: { location: 2, type: 'f32' },
    },
  },
} as const;

export const UV_SHADER = {
  label: 'fixture/uv',
  vertexInputs: {
    vs: {
      position: { location: 0, type: 'vec3<f32>' },
      uv: { location: 1, type: 'vec2<f32>' },
    },
  },
} as const;

export const ID_SHADER = {
  label: 'fixture/ids',
  vertexInputs: {
    vs: {
      posRelCamMpc: { location: 0, type: 'vec3<f32>' },
      packedId: { location: 1, type: 'u32' },
    },
  },
} as const;
