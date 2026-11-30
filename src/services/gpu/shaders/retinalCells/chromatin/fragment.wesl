// retinalCells/chromatin/fragment.wesl — an item's ellipsoid hit on its square (fsBead), a near
// nucleosome's mesh (fsNucleosome) and a linker's tube on its ribbon (fsLinker), shaded as the
// cell's tissue under the eye's light, darkened by the light the neighbours leave and hazed by the
// chromatin in front (`clearAt`). The cut and the envelope drop whole items in the vertex stage:
// cutting the shaded point instead left the rim of an item whose near side was cut, a ring. Depth
// is the square's, at the item's centre: a written depth would end early-z for every item.

import package::eye::io::eye;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::retinalCells::chromatin::io::ChromatinBeadOut;
import package::retinalCells::chromatin::io::ChromatinLinkerOut;
import package::retinalCells::chromatin::io::tiles;
import package::retinalCells::chromatin::item::rotateByQuat;
import package::retinalCells::chromatin::io::ChromatinNucleosomeOut;
import package::retinalCells::chromatin::nucleosome::paintedDna;

// Linear albedos (createChromatinRenderer, sRGB-decoded on the CPU): the histones, the DNA, the
// machines (cohesin, CTCF, Pol II) and the envelope's inner wall the haze turns them into.
override CHROMATIN_R: f32;
override CHROMATIN_G: f32;
override CHROMATIN_B: f32;
override DNA_R: f32;
override DNA_G: f32;
override DNA_B: f32;
override MACHINE_R: f32;
override MACHINE_G: f32;
override MACHINE_B: f32;
override WALL_R: f32;
override WALL_G: f32;
override WALL_B: f32;
// CHROMATIN_FOG_LENGTH_NM and the seen depth (CHROMATIN_SEEN_DEPTH_UM), nm.
override FOG_LENGTH_NM: f32;
override SEEN_DEPTH_NM: f32;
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

// How much of an item's own look the haze leaves (1 clear, 0 the wall). The haze stands for the
// chromatin behind the drawn items, so it runs over the sight line's depth in chromatin, its empty
// stretch `emptyNm` (vertex.wesl `emptyAt`) left out: seen from outside, the nucleus's skin stays
// crisp. It is rescaled to reach the wall exactly at the seen depth, where the vertex stage drops items.
fn clearAt(tile: u32, positionNm: vec3<f32>, emptyNm: f32) -> f32 {
  let depth = max(length(tiles[tile].cameraNm - positionNm) - emptyNm, 0.0);
  let last = exp(-SEEN_DEPTH_NM / FOG_LENGTH_NM);
  return saturate((exp(-depth / FOG_LENGTH_NM) - last) / (1.0 - last));
}

// The haze turns the item into the wall as the wall itself is lit (its albedo, facing the camera,
// none of the neighbours' shade), so a far item fades into the wall behind it, not onto a flat colour.
fn chromatinRadiance(tile: u32, positionNm: vec4<f32>, normal: vec3<f32>, albedo: vec3<f32>, light: f32) -> vec4<f32> {
  let point = litPoint(tile, positionNm.xyz);
  let clear = clearAt(tile, positionNm.xyz, positionNm.w);
  let view = normalize(point - eye.cameraPosMm);
  let facing = normalize(mix(-view, select(normal, -normal, dot(normal, view) > 0.0), clear));
  let tint = mix(vec3<f32>(WALL_R, WALL_G, WALL_B), albedo, clear);
  let tissue = Tissue(tint, CELL_SURFACE.x, CELL_SURFACE.y, CELL_SURFACE.z, 0.0, ANY_FIBRE);
  let radiance = tissueRadiance(point, facing, facing, view, tissue, length(fwidth(normal)));
  return vec4<f32>(mix(1.0, light, clear) * radiance, 1.0);
}

// The DNA's share of a far nucleosome's colour, kept under half so the far nucleus keeps the
// protein's plum of the palette [A].
const FAR_DNA_SHARE: f32 = 0.35;

// A hit in an item's frame (nm round its centre) shaded under the eye's light, darkened by the
// light its neighbours leave it (vertex.wesl's tileKind); `centreNm.w` its empty stretch.
fn shadeBead(tileKind: u32, centreNm: vec4<f32>, rotation: vec4<f32>, local: vec3<f32>, localNormal: vec3<f32>, albedo: vec3<f32>) -> vec4<f32> {
  let tile = tileKind & 0xffffu;
  let light = f32(tileKind >> 24u) / 255.0;
  let normal = litNormal(tile, rotateByQuat(rotation, localNormal));
  let hit = centreNm.xyz + rotateByQuat(rotation, local);
  return chromatinRadiance(tile, vec4<f32>(hit, centreNm.w), normal, albedo, light);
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
  return chromatinRadiance(tile, in.positionNm, litNormal(tile, in.normalNm), albedo, light);
}

@fragment
fn fsLinker(in: ChromatinLinkerOut) -> @location(0) vec4<f32> {
  let across = clamp(in.across, -1.0, 1.0);
  let tube = in.side * across + in.facing * sqrt(1.0 - across * across);
  let dna = vec3<f32>(DNA_R, DNA_G, DNA_B);
  return chromatinRadiance(in.tile, in.positionNm, litNormal(in.tile, tube), dna, 1.0);
}
