// eye/refraction.wesl — what a ray leaving the clear tissues meets, traced through the eye's analytic
// surfaces and shaded from their maps, for the cornea's and the lens's cut sections
// (cutFaceFragment.wesl) and the lens body (lensFragment.wesl). In the aqueous a ray meets the iris
// front (optics.wesl `irisHit`, its map read as iris.wesl reads it) or passes the pupil into the
// lens; out of the lens it meets the retina, a sphere round its map's centre, or from behind passes
// the pupil and the cornea. Past the cut's plane nothing is left in its way, so it sees the room. A
// ray that ends on anything with no analytic form here (the angle, the ciliary body, the iris back,
// cut faces, muscles) is `SIGHT_NONE`, and its caller shows its plain unrefracted see-through.
// Per pixel: one iris read, or two retina reads, or the room's radiance.

import package::eye::io::eye;
import package::eye::iris::IrisSample;
import package::eye::iris::irisMap;
import package::eye::iris::irisRadiance;
import package::eye::iris::irisSampler;
import package::eye::iris::irisTextureUv;
import package::eye::iris::irisUvGradients;
import package::eye::lensBody::ellipsoidSpan;
import package::eye::lensBody::keptSpan;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::optics::AQUEOUS_INDEX;
import package::eye::optics::IRIS_MEAN_Z;
import package::eye::optics::LENS_INDEX;
import package::eye::optics::MIN_AQUEOUS_DEPTH_RATE;
import package::eye::optics::irisHit;
import package::eye::optics::irisRestRadius;
import package::eye::optics::leaveCornea;
import package::eye::optics::lensFrontHit;
import package::eye::optics::lensFrontNormal;
import package::eye::oraSerrata::retinaShare;
import package::eye::retina::CENTRE_Z_MM;
import package::eye::retina::ORA_Z_MM;
import package::eye::retina::retinaChart;
import package::eye::retina::retinaMaterialMap;
import package::eye::retina::retinaReflectance;
import package::eye::retina::retinaReliefMap;
import package::eye::sclera::scleraSampler;
import package::lib::analyticSphere::UvGradients;
import package::lib::math::PI;

// Set per pipeline (`refractionConstants`): the retina's radius round the map's centre, mm.
override RETINA_RADIUS_MM: f32 = 0.0;

const SIGHT_NONE: u32 = 0u;
const SIGHT_ROOM: u32 = 1u;
const SIGHT_IRIS: u32 = 2u;
const SIGHT_RETINA: u32 = 3u;

// What a traced ray meets: the room along `dir` from `point`, or the iris or retina at `point`.
struct Sight {
  kind: u32,
  point: vec3<f32>,
  dir: vec3<f32>,
};

// A ray out of the lens: what it meets, and the far face it left by (`exit`, its `outward` normal,
// after `spanMm` inside), whose own mirror and scatter the caller adds (lensBody.wesl).
struct LensSight {
  sight: Sight,
  exit: vec3<f32>,
  outward: vec3<f32>,
  spanMm: f32,
};

// What a sight's shading takes derivatives for: its map footprint, the iris's or the retina's by
// kind, the retina's share against the ora serrata (`retinaShare`), and the ray's spread over the
// pixel, radians: the room's blur, since a bent ray fans out and a sharp read of the environment
// cube scattered over its whole mip 0 cost 4 ms behind the lens.
struct SightFootprint {
  gradients: UvGradients,
  retinaShare: f32,
  spreadRad: f32,
};

// The cut removed everything past its plane (clip.wesl); all zero, no cut, keeps every point.
fn pastCut(point: vec3<f32>) -> bool {
  return dot(eye.clipPlane.xyz, point) - eye.clipPlane.w > 0.0;
}

// Off (the bench's toggle) its callers skip the trace and every read, for the plain see-through.
// Uniform, so a branch on it keeps `sightFootprint`'s derivatives in uniform control flow.
fn refracting() -> bool {
  return eye.cutEdge.z > 0.5;
}

fn roomSight(point: vec3<f32>, dir: vec3<f32>) -> Sight {
  return Sight(select(SIGHT_NONE, SIGHT_ROOM, dot(dir, dir) > 0.5), point, dir);
}

// A ray behind the iris, from `origin` along unit `dir`: the retina seen from inside, or forward
// through the pupil and out of the cornea; short of the ora serrata (pars plana) nothing.
fn sightPastLens(origin: vec3<f32>, dir: vec3<f32>) -> Sight {
  let fromCentre = origin - vec3<f32>(0.0, 0.0, CENTRE_Z_MM);
  let halfB = dot(fromCentre, dir);
  let discriminant = halfB * halfB - dot(fromCentre, fromCentre) + RETINA_RADIUS_MM * RETINA_RADIUS_MM;
  let retinaAlong = -halfB + sqrt(max(discriminant, 0.0));
  if (dir.z > 0.0) {
    let irisAlong = (IRIS_MEAN_Z - origin.z) / dir.z;
    let irisPoint = origin + dir * irisAlong;
    if (discriminant < 0.0 || irisAlong < retinaAlong) {
      if (pastCut(irisPoint)) {
        return roomSight(origin, dir);
      }
      if (length(irisPoint.xy) < eye.pupil.x) {
        return roomSight(irisPoint, leaveCornea(irisPoint, dir));
      }
      return Sight(SIGHT_NONE, irisPoint, dir);
    }
  }
  let retinaPoint = origin + dir * retinaAlong;
  if (discriminant < 0.0) {
    return Sight(SIGHT_NONE, retinaPoint, dir);
  }
  if (pastCut(retinaPoint)) {
    return roomSight(origin, dir);
  }
  return Sight(select(SIGHT_NONE, SIGHT_RETINA, retinaPoint.z < ORA_Z_MM), retinaPoint, dir);
}

// A ray inside the lens from `entry` along unit `dir`, the lens the ellipsoid (`centre`, `radii`):
// out of its far face, or out of the cut's plane into the air.
fn sightThroughLens(entry: vec3<f32>, dir: vec3<f32>, centre: vec3<f32>, radii: vec3<f32>) -> LensSight {
  let far = ellipsoidSpan(entry, dir, centre, radii).y;
  let kept = keptSpan(entry, dir, vec2<f32>(0.0, far)).y;
  if (kept < far) {
    let exit = entry + dir * kept;
    let out = refract(dir, -eye.clipPlane.xyz, LENS_INDEX);
    return LensSight(roomSight(exit, out), exit, eye.clipPlane.xyz, kept);
  }
  let exit = entry + dir * far;
  let outward = normalize((exit - centre) / (radii * radii));
  let out = refract(dir, -outward, LENS_INDEX / AQUEOUS_INDEX);
  var sight = Sight(SIGHT_NONE, exit, dir);
  if (dot(out, out) > 0.5) {
    sight = sightPastLens(exit, out);
  }
  return LensSight(sight, exit, outward, far);
}

// A ray in the aqueous from `origin` (in front of the iris) along unit `dir`: the iris front, or
// through the pupil into the lens; one heading forward leaves by the cornea, one skimming the iris
// ends in the angle.
fn sightInAqueous(origin: vec3<f32>, dir: vec3<f32>, lensCentre: vec3<f32>, lensRadii: vec3<f32>) -> Sight {
  if (pastCut(origin)) {
    return roomSight(origin, dir);
  }
  if (dir.z > 0.0) {
    return roomSight(origin, leaveCornea(origin, dir));
  }
  if (dir.z > -MIN_AQUEOUS_DEPTH_RATE) {
    return Sight(SIGHT_NONE, origin, dir);
  }
  let irisPoint = irisHit(origin, dir);
  if (pastCut(irisPoint)) {
    return roomSight(origin, dir);
  }
  let radius = length(irisPoint.xy);
  if (radius >= eye.pupil.x) {
    return Sight(select(SIGHT_NONE, SIGHT_IRIS, radius <= eye.pupil.y), irisPoint, dir);
  }
  let lensAlong = lensFrontHit(origin, dir);
  if (lensAlong < 0.0) {
    return sightPastLens(irisPoint, dir);
  }
  let lensPoint = origin + dir * lensAlong;
  if (pastCut(lensPoint)) {
    return roomSight(origin, dir);
  }
  let inLens = refract(dir, lensFrontNormal(lensPoint), AQUEOUS_INDEX / LENS_INDEX);
  return sightThroughLens(lensPoint, inLens, lensCentre, lensRadii).sight;
}

// Takes derivatives: call in uniform control flow.
fn sightFootprint(sight: Sight) -> SightFootprint {
  let irisUv = irisTextureUv(sight.point, irisRestRadius(length(sight.point.xy)).radiusMm);
  let iris = irisUvGradients(sight.point, irisUv);
  let retinaUv = retinaChart(sight.point).uv;
  let retina = UvGradients(dpdx(retinaUv), dpdy(retinaUv));
  let share = retinaShare(sight.point, ORA_Z_MM);
  let isIris = sight.kind == SIGHT_IRIS;
  let gradients = UvGradients(select(retina.ddx, iris.ddx, isIris), select(retina.ddy, iris.ddy, isIris));
  return SightFootprint(gradients, share, length(fwidth(sight.dir)));
}

// The light a sight sends back along its ray.
fn sightRadiance(sight: Sight, footprint: SightFootprint) -> vec3<f32> {
  let gradients = footprint.gradients;
  if (sight.kind == SIGHT_ROOM) {
    return glossyRadiance(sight.point, sight.dir, footprint.spreadRad);
  }
  if (sight.kind == SIGHT_IRIS) {
    let radius = length(sight.point.xy);
    let uv = irisTextureUv(sight.point, irisRestRadius(radius).radiusMm);
    let texel = textureSampleGrad(irisMap, irisSampler, uv, gradients.ddx, gradients.ddy);
    return irisRadiance(IrisSample(sight.point, radius, texel, vec2<f32>(0.0), radius, gradients));
  }
  let uv = retinaChart(sight.point).uv;
  let material = textureSampleGrad(retinaMaterialMap, scleraSampler, uv, gradients.ddx, gradients.ddy);
  let relief = textureSampleGrad(retinaReliefMap, scleraSampler, uv, gradients.ddx, gradients.ddy);
  let reflectance = retinaReflectance(material, relief, footprint.retinaShare);
  let inward = normalize(vec3<f32>(0.0, 0.0, CENTRE_Z_MM) - sight.point);
  return reflectance / PI * diffuseIrradiance(sight.point, inward, vec3<f32>(0.0));
}
