// eye/vertexIris.wesl — the iris mesh, modelled at the rest pupil, moved onto the iris the cornea's
// trace draws for the view's pupil (optics.wesl), through the same tables. Each vertex keeps its
// angle. Inward of the join the margin's roll shifts whole, as the traced torus does; outward, the
// radius eases onto the remap's (`irisTableAtRest`), and the height takes the traced front's
// change there, front and back alike, so the iris keeps its thickness and the rim stays closed.
// On the roll the pupil's edge then moves it in as it does the traced torus (`pupilEdgeShift`).
// The normal follows by the map's inverse-transpose. Two coarse texture reads; about 7 uniform reads.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::iris::pupilEdge;
import package::eye::optics::IrisHeight;
import package::eye::optics::ON_AXIS_MM;
import package::eye::optics::PUPIL_RADIUS_REST_MM;
import package::eye::optics::irisFront;
import package::eye::optics::irisFrontFromPupil;
import package::eye::optics::irisSegmentAt;
import package::eye::optics::irisTableAtRest;
import package::eye::optics::pupilEdgeShift;
import package::eye::optics::rollJoinRadius;

// Rest mm past the join over which the roll's shift gives way to the remap. The two disagree by up
// to 0.09 mm at the join, and narrower than this folds the mesh at the widest pupil (4 mm, whose
// remap squeezes the tissue there to half).
const REMAP_EASE_MM: f32 = 0.6;

@vertex
fn vs(@location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>) -> EyeVertexOut {
  let restMm = max(length(positionMm.xy), ON_AXIS_MM);
  let shiftMm = eye.pupil.x - PUPIL_RADIUS_REST_MM;
  let restJoinMm = rollJoinRadius() - shiftMm;
  // The remap's radius and the rest front's profile, held at the join inward of it.
  let along = irisTableAtRest(max(restMm, restJoinMm));
  let segment = irisSegmentAt(along);
  let ends = segment.ends;
  let remappedMm = eye.pupil.x + along / eye.pupil.z;
  let remappedRate = 1.0 / ((ends.w - ends.z) * eye.pupil.z);
  let restProfile = IrisHeight(mix(ends.x, ends.y, segment.fraction), (ends.y - ends.x) / (ends.w - ends.z));

  let ease = saturate((restMm - restJoinMm) / REMAP_EASE_MM);
  let blend = ease * ease * (3.0 - 2.0 * ease);
  let blendRate = 6.0 * ease * (1.0 - ease) / REMAP_EASE_MM;
  let shiftedMm = restMm + shiftMm;
  let radiusMm = mix(shiftedMm, remappedMm, blend);
  let radiusRate = mix(1.0, remappedRate, blend) + (remappedMm - shiftedMm) * blendRate;

  // The traced front here less the rest front there: zero on the roll and wherever the radius is
  // the remap's, since both then read the same table entry.
  let front = irisFront(radiusMm);
  let restFront = irisFrontFromPupil(restMm - PUPIL_RADIUS_REST_MM, restProfile);
  let liftMm = front.zMm - restFront.zMm;
  let liftRate = front.slope * radiusRate - restFront.slope;

  let edge = pupilEdgeShift(radiusMm, pupilEdge(positionMm.xy));
  let edgedMm = radiusMm - edge.inwardMm;
  let edgedRate = radiusRate * edge.radiusRate;

  let outward = positionMm.xy / restMm;
  let around = vec2<f32>(-outward.y, outward.x);
  let normalOut = dot(normal.xy, outward);
  let normalAround = normal.xy - normalOut * outward;
  let moved = vec3<f32>(positionMm.xy * (edgedMm / restMm), positionMm.z + liftMm);
  var out: EyeVertexOut;
  out.clip = eye.viewProj * vec4<f32>(moved, 1.0);
  out.positionMm = moved;
  out.normal = normalize(vec3<f32>((outward - around * (edge.turnRate / edgedMm)) * (normalOut - liftRate * normal.z)
    + normalAround * (edgedRate * restMm / edgedMm), edgedRate * normal.z));
  return out;
}
