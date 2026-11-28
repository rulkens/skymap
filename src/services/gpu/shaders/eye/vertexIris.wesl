// eye/vertexIris.wesl — the iris mesh, modelled at the rest pupil, moved onto the iris the cornea's
// trace draws for the view's pupil (optics.wesl), through the same tables. Each vertex keeps its
// angle; its radius and height move by `irisMove`, which the cut face inverts (`irisRestPoint`).
// On the roll the pupil's edge then moves it in as it does the traced torus (`pupilEdgeShift`).
// The normal follows by the map's inverse-transpose. Two coarse texture reads; about 7 uniform reads.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::iris::pupilEdge;
import package::eye::optics::ON_AXIS_MM;
import package::eye::optics::irisMove;
import package::eye::optics::pupilEdgeShift;

@vertex
fn vs(@location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>) -> EyeVertexOut {
  let restMm = max(length(positionMm.xy), ON_AXIS_MM);
  let carried = irisMove(restMm);
  let edge = pupilEdgeShift(carried.radiusMm, pupilEdge(positionMm.xy));
  let edgedMm = carried.radiusMm - edge.inwardMm;
  let edgedRate = carried.radiusRate * edge.radiusRate;

  let outward = positionMm.xy / restMm;
  let around = vec2<f32>(-outward.y, outward.x);
  let normalOut = dot(normal.xy, outward);
  let normalAround = normal.xy - normalOut * outward;
  let moved = vec3<f32>(positionMm.xy * (edgedMm / restMm), positionMm.z + carried.liftMm);
  var out: EyeVertexOut;
  out.clip = eye.viewProj * vec4<f32>(moved, 1.0);
  out.positionMm = moved;
  out.normal = normalize(vec3<f32>((outward - around * (edge.turnRate / edgedMm)) * (normalOut - carried.liftRate * normal.z)
    + normalAround * (edgedRate * restMm / edgedMm), edgedRate * normal.z));
  return out;
}
