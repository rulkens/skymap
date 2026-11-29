// eyeBench/chromatin/fragment.wesl — an item's ellipsoid hit on its square (fsBead) and a linker's
// tube on its ribbon (fsLinker), shaded as the cell's tissue under the eye's light. The cut and the
// envelope drop whole items in the vertex stage: cutting the shaded point instead left the rim of
// an item whose near side was cut, a ring. Depth is the square's, at the item's centre: a written
// depth would end early-z for every item.

import package::eye::io::eye;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::eyeBench::chromatin::io::ChromatinBeadOut;
import package::eyeBench::chromatin::io::ChromatinLinkerOut;
import package::eyeBench::chromatin::io::tiles;
import package::eyeBench::chromatin::item::rotateByQuat;

// Linear albedos (createChromatinRenderer, sRGB-decoded on the CPU): DNA and its histones, and the
// machines (cohesin, CTCF, Pol II).
override CHROMATIN_R: f32;
override CHROMATIN_G: f32;
override CHROMATIN_B: f32;
override MACHINE_R: f32;
override MACHINE_G: f32;
override MACHINE_B: f32;
// The cell's tissue lobe (tissueFragment.wesl), so the chromatin sits under the same light.
const CELL_SURFACE = vec3<f32>(0.3, 0.03, 0.25);
const ANY_FIBRE = vec3<f32>(1.0, 0.0, 0.0);
fn litPoint(tile: u32, positionNm: vec3<f32>) -> vec3<f32> {
  return (tiles[tile].eyeFromTile * vec4<f32>(positionNm, 1.0)).xyz;
}

fn litNormal(tile: u32, normalNm: vec3<f32>) -> vec3<f32> {
  let toLit = tiles[tile].eyeFromTile;
  return normalize(mat3x3<f32>(toLit[0].xyz, toLit[1].xyz, toLit[2].xyz) * normalNm);
}

fn chromatinRadiance(point: vec3<f32>, normal: vec3<f32>, albedo: vec3<f32>) -> vec3<f32> {
  let view = normalize(point - eye.cameraPosMm);
  let facing = select(normal, -normal, dot(normal, view) > 0.0);
  let tissue = Tissue(albedo, CELL_SURFACE.x, CELL_SURFACE.y, CELL_SURFACE.z, 0.0, ANY_FIBRE);
  return tissueRadiance(point, facing, facing, view, tissue, length(fwidth(normal)));
}

@fragment
fn fsBead(in: ChromatinBeadOut) -> @location(0) vec4<f32> {
  // The ray from the camera against the unit sphere, by its closest approach (stable in f32).
  let along = dot(in.direction, in.direction);
  let closest = in.origin - dot(in.origin, in.direction) / along * in.direction;
  let miss = 1.0 - dot(closest, closest);
  if (miss < 0.0) {
    discard;
  }
  let unitHit = closest - sqrt(miss / along) * in.direction;
  let axes = in.axes;
  let tile = in.tileKind & 0xffffu;
  let point = litPoint(tile, in.centreNm + rotateByQuat(in.rotation, unitHit * axes));
  let normal = litNormal(tile, rotateByQuat(in.rotation, normalize(unitHit / axes)));
  let chromatin = vec3<f32>(CHROMATIN_R, CHROMATIN_G, CHROMATIN_B);
  let machine = vec3<f32>(MACHINE_R, MACHINE_G, MACHINE_B);
  let albedo = select(machine, chromatin, (in.tileKind >> 16u) == 0u);
  return vec4<f32>(chromatinRadiance(point, normal, albedo), 1.0);
}

@fragment
fn fsLinker(in: ChromatinLinkerOut) -> @location(0) vec4<f32> {
  let point = litPoint(in.tile, in.positionNm);
  let across = clamp(in.across, -1.0, 1.0);
  let tube = in.side * across + in.facing * sqrt(1.0 - across * across);
  let chromatin = vec3<f32>(CHROMATIN_R, CHROMATIN_G, CHROMATIN_B);
  return vec4<f32>(chromatinRadiance(point, litNormal(in.tile, tube), chromatin), 1.0);
}
