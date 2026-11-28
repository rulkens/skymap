// eye/vertexCutFace.wesl — the cut face: one square in the cut plane (io.wesl `clipPlane`), built
// from the vertex index (6 vertices, no buffers), centred where the plane passes the tissue map's
// middle and wide enough to cover the map's whole solid of revolution in any plane.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;

// The map's bounding sphere: r 0..12.8 mm, z +0.3..-25.3 mm (cutFaceFragment.wesl), centre on the
// axis halfway down, radius sqrt(12.8^2 + 12.8^2) rounded up.
const MAP_CENTRE_MM = vec3<f32>(0.0, 0.0, -12.5);
const MAP_REACH_MM: f32 = 18.2;
const CORNERS = array<vec2<f32>, 6>(
  vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, 1.0), vec2<f32>(-1.0, 1.0),
);

@vertex
fn vs(@builtin(vertex_index) index: u32) -> EyeVertexOut {
  let plane = eye.clipPlane;
  let normal = normalize(plane.xyz);
  let foot = MAP_CENTRE_MM - (dot(plane.xyz, MAP_CENTRE_MM) - plane.w) / dot(plane.xyz, plane.xyz) * plane.xyz;
  // Any axis not along the normal spans the plane; the face is square, so its turn is free.
  let helper = select(vec3<f32>(1.0, 0.0, 0.0), vec3<f32>(0.0, 1.0, 0.0), abs(normal.x) > 0.9);
  let across = normalize(cross(normal, helper));
  let along = cross(normal, across);
  let corner = CORNERS[index] * MAP_REACH_MM;
  var out: EyeVertexOut;
  out.positionMm = foot + across * corner.x + along * corner.y;
  out.clip = eye.viewProj * vec4<f32>(out.positionMm, 1.0);
  out.normal = normal;
  return out;
}
