// retinalCells/chromatin/fragment.wesl — an item's ellipsoid hit on its square (fsBead), a near
// nucleosome's mesh (fsNucleosome) and a linker's tube on its ribbon (fsLinker), shaded as the
// cell's tissue under the eye's light, darkened by the light the neighbours leave. The cut and the
// envelope drop whole items in the vertex stage: cutting the shaded point instead left the rim of
// an item whose near side was cut, a ring. Depth is the square's, at the item's centre: a written
// depth would end early-z for every item.

import package::eye::io::eye;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::retinalCells::chromatin::io::ChromatinBeadOut;
import package::retinalCells::chromatin::io::ChromatinLinkerOut;
import package::retinalCells::chromatin::io::tiles;
import package::retinalCells::chromatin::item::rotateByQuat;
import package::retinalCells::chromatin::io::ChromatinNucleosomeOut;
import package::retinalCells::chromatin::nucleosome::paintedDna;

// Linear albedos (createChromatinRenderer, sRGB-decoded on the CPU): the histones, the DNA, and
// the machines (cohesin, CTCF, Pol II).
override CHROMATIN_R: f32;
override CHROMATIN_G: f32;
override CHROMATIN_B: f32;
override DNA_R: f32;
override DNA_G: f32;
override DNA_B: f32;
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

// The DNA's share of a far nucleosome's colour, kept under half so the far nucleus keeps the
// protein's plum of the palette [A].
const FAR_DNA_SHARE: f32 = 0.35;

// A hit in an item's frame (nm round its centre) shaded under the eye's light, darkened by the
// light its neighbours leave it (vertex.wesl's tileKind).
fn shadeBead(tileKind: u32, centreNm: vec3<f32>, rotation: vec4<f32>, local: vec3<f32>, localNormal: vec3<f32>, albedo: vec3<f32>) -> vec4<f32> {
  let tile = tileKind & 0xffffu;
  let light = f32(tileKind >> 24u) / 255.0;
  let point = litPoint(tile, centreNm + rotateByQuat(rotation, local));
  let normal = litNormal(tile, rotateByQuat(rotation, localNormal));
  return vec4<f32>(light * chromatinRadiance(point, normal, albedo), 1.0);
}

// Every item as an ellipsoid; a nucleosome with its wrap painted on, fading to the far colour.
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
  let protein = vec3<f32>(CHROMATIN_R, CHROMATIN_G, CHROMATIN_B);
  let dna = vec3<f32>(DNA_R, DNA_G, DNA_B);
  let painted = mix(protein, dna, paintedDna(unitHit));
  let nucleosome = mix(painted, mix(protein, dna, FAR_DNA_SHARE), saturate(in.axes.w - 1.0));
  let machine = vec3<f32>(MACHINE_R, MACHINE_G, MACHINE_B);
  let albedo = select(machine, nucleosome, ((in.tileKind >> 16u) & 255u) == 0u);
  return shadeBead(in.tileKind, in.centreNm, in.rotation, unitHit * in.axes.xyz, normalize(unitHit / in.axes.xyz), albedo);
}

// A near nucleosome's mesh (vsNucleosome): opaque, no discard, so the depth test hides what is
// behind it before it shades.
@fragment
fn fsNucleosome(in: ChromatinNucleosomeOut) -> @location(0) vec4<f32> {
  let tile = in.tileKind & 0xffffu;
  let light = f32(in.tileKind >> 24u) / 255.0;
  let albedo = mix(vec3<f32>(CHROMATIN_R, CHROMATIN_G, CHROMATIN_B), vec3<f32>(DNA_R, DNA_G, DNA_B), in.dna);
  let radiance = chromatinRadiance(litPoint(tile, in.positionNm), litNormal(tile, in.normalNm), albedo);
  return vec4<f32>(light * radiance, 1.0);
}

@fragment
fn fsLinker(in: ChromatinLinkerOut) -> @location(0) vec4<f32> {
  let point = litPoint(in.tile, in.positionNm);
  let across = clamp(in.across, -1.0, 1.0);
  let tube = in.side * across + in.facing * sqrt(1.0 - across * across);
  let dna = vec3<f32>(DNA_R, DNA_G, DNA_B);
  return vec4<f32>(chromatinRadiance(point, litNormal(in.tile, tube), dna), 1.0);
}
