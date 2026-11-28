// eyeBench/leader/vertex.wesl — a leader's line and its end dot as instanced quads over px.

import package::eyeBench::leader::io::LeaderUniforms;
import package::eyeBench::leader::io::LeaderVsIn;
import package::eyeBench::leader::io::LeaderVsOut;

// Room around the ink for the dark casing and the edge fade.
const CASING_PX: f32 = 1.5;

@group(0) @binding(0) var<uniform> uniforms: LeaderUniforms;

fn ndcOf(atPx: vec2<f32>) -> vec4<f32> {
  return vec4<f32>(atPx.x / uniforms.viewportPx.x * 2.0 - 1.0, 1.0 - atPx.y / uniforms.viewportPx.y * 2.0, 0.0, 1.0);
}

fn cornerOf(vertexIndex: u32) -> vec2<f32> {
  return vec2<f32>(f32(vertexIndex & 1u), f32((vertexIndex >> 1u) & 1u));
}

@vertex
fn vsLine(in: LeaderVsIn, @builtin(vertex_index) vertexIndex: u32) -> LeaderVsOut {
  let corner = cornerOf(vertexIndex);
  let fromPx = in.seg.xy;
  let toPx = in.seg.zw;
  let deltaPx = toPx - fromPx;
  let len = length(deltaPx);
  let along = select(vec2<f32>(1.0, 0.0), deltaPx / len, len > 0.0);
  let across = vec2<f32>(-along.y, along.x);
  let half = uniforms.widthPx * 0.5;
  let offset = (corner.y * 2.0 - 1.0) * (half + CASING_PX);
  return LeaderVsOut(ndcOf(mix(fromPx, toPx, corner.x) + across * offset), in.color, vec4<f32>(0.0, offset, half, 0.0));
}

@vertex
fn vsDot(in: LeaderVsIn, @builtin(vertex_index) vertexIndex: u32) -> LeaderVsOut {
  let radius = uniforms.dotRadiusPx;
  let local = (cornerOf(vertexIndex) * 2.0 - vec2<f32>(1.0, 1.0)) * (radius + CASING_PX);
  return LeaderVsOut(ndcOf(in.seg.zw + local), in.color, vec4<f32>(local, radius, 1.0));
}
