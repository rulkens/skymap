import { describe, expect, it } from 'vitest';
import { parseEyeGlb } from '../../../../../src/layers/eye/globe/load/parseEyeGlb';
import { surfaceOcclusion } from '../../../../../src/layers/eye/globe/utils/mesh/surfaceOcclusion';

const FLOAT = 5126;
const USHORT = 5123;

type Primitive = {
  positions: number[];
  normals: number[];
  indices: number[];
  material?: string;
  uvs?: number[];
  occlusion?: number[];
};

/** A GLB the way `whole_eye.py` writes one: named nodes, primitives keyed by material, one buffer. */
function glbOf(meshes: Record<string, Primitive | Primitive[]>): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  let binLength = 0;
  const bufferViews: { byteOffset: number }[] = [];
  const accessors: { bufferView: number; componentType: number; count: number; type: string }[] =
    [];
  const materials: { name: string }[] = [];
  const add = (bytes: Uint8Array, componentType: number, count: number, type: string): number => {
    bufferViews.push({ byteOffset: binLength });
    chunks.push(bytes);
    // Every view starts 4-aligned, as in the exporter's file.
    binLength += Math.ceil(bytes.byteLength / 4) * 4;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count, type });
    return accessors.length - 1;
  };
  const floats = (values: number[], width: number, type: string) =>
    add(new Uint8Array(Float32Array.from(values).buffer), FLOAT, values.length / width, type);
  const primitiveOf = ({ positions, normals, indices, material, uvs, occlusion }: Primitive) => ({
    attributes: {
      POSITION: floats(positions, 3, 'VEC3'),
      NORMAL: floats(normals, 3, 'VEC3'),
      ...(uvs === undefined ? {} : { TEXCOORD_0: floats(uvs, 2, 'VEC2') }),
      // As blender/ambient_occlusion.py's point attribute comes out of the glTF exporter.
      ...(occlusion === undefined ? {} : { _OCCLUSION: floats(occlusion, 2, 'VEC2') }),
    },
    indices: add(
      new Uint8Array(Uint16Array.from(indices).buffer),
      USHORT,
      indices.length,
      'SCALAR',
    ),
    ...(material === undefined ? {} : { material: materials.push({ name: material }) - 1 }),
  });
  const names = Object.keys(meshes);
  const doc = {
    nodes: names.map((name, mesh) => ({ name, mesh })),
    meshes: names.map((name) => ({ primitives: [meshes[name]!].flat().map(primitiveOf) })),
    materials,
    accessors,
    bufferViews,
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(doc));
  const jsonLength = Math.ceil(jsonBytes.byteLength / 4) * 4;
  const out = new Uint8Array(12 + 8 + jsonLength + 8 + binLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.byteLength, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jsonLength);
  out.set(jsonBytes, 20);
  const binAt = 20 + jsonLength;
  view.setUint32(binAt, binLength, true);
  view.setUint32(binAt + 4, 0x004e4942, true);
  bufferViews.forEach(({ byteOffset }, i) => out.set(chunks[i]!, binAt + 8 + byteOffset));
  return out.buffer;
}

const triangle = (z: number, material?: string): Primitive => ({
  positions: [0, 0, z, 1, 0, z, 0, 1, z],
  normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
  indices: [0, 1, 2],
  ...(material === undefined ? {} : { material }),
});

// The flat front at 3.5 mm, then three margin vertices on a 0.2 mm circle round (2.2, -4.3).
const IRIS: Primitive = {
  ...triangle(-4),
  positions: [
    3.5, 0, -4.1, 0, 3.5, -4.1, -3.5, 0, -4.1, 2, 0, -4.3, 0, 2.06, -4.44, 2.06, 0, -4.16,
  ],
};
// Two front vertices fix the lens front sphere; the third is its back.
const LENS: Primitive = { ...triangle(-5), positions: [0, 0, -4.25, 1, 0, -4.3, 0, 0, -8] };

describe('parseEyeGlb', () => {
  it('splits the outer shell by material, the nerve apart from the sclera, and widens indices', () => {
    const geometry = parseEyeGlb(
      glbOf({
        'outer shell': [
          triangle(0, 'cornea front'),
          // A 3-index uint16 view leaves the next view 2 bytes of padding to skip.
          triangle(-3, 'sclera outer'),
          triangle(-30, 'optic nerve sheath'),
        ],
        iris: IRIS,
        lens: LENS,
      }),
    );
    expect([...geometry.cornea.positions]).toEqual(triangle(0).positions);
    expect([...geometry.sclera.positions]).toEqual(triangle(-3).positions);
    expect(geometry.opticNerve.map((surface) => surface.material)).toEqual(['optic nerve sheath']);
    expect(geometry.cornea.indices).toBeInstanceOf(Uint32Array);
    expect([...geometry.opticNerve[0]!.indices]).toEqual([0, 1, 2]);
    expect(geometry.surfaces.muscles).toEqual([]);
    expect(geometry.irisProfileZ[15]).toBeCloseTo(-4.1, 5);
    expect(geometry.irisRootRadiusMm).toBeCloseTo(3.5, 5);
    expect(geometry.irisMargin.centreZMm).toBeCloseTo(-4.3, 2);
    expect(geometry.lensFront.centreZMm + geometry.lensFront.radiusMm).toBeCloseTo(-4.25, 2);
  });

  it('keeps every primitive of a sub-layer’s nodes, uv where the file has it', () => {
    const geometry = parseEyeGlb(
      glbOf({
        'outer shell': [triangle(0, 'cornea front'), triangle(-3, 'sclera outer')],
        iris: IRIS,
        lens: LENS,
        'medial rectus': [
          { ...triangle(-10, 'extraocular muscle'), uvs: [0, 0, 0.5, 0, 1, 1] },
          triangle(-11, 'extraocular tendon'),
        ],
        trochlea: triangle(-2, 'trochlea'),
      }),
    );
    expect(
      geometry.surfaces.muscles.map(({ node, material, uvs }) => [node, material, uvs?.[2]]),
    ).toEqual([
      ['medial rectus', 'extraocular muscle', 0.5],
      ['medial rectus', 'extraocular tendon', undefined],
      ['trochlea', 'trochlea', undefined],
    ]);
  });

  it('reads the baked occlusion where the file has it, and unoccluded buffers fill in where not', () => {
    const occlusion = [1, 0.9, 0.8, 0.4, 0.7, 0.2];
    const geometry = parseEyeGlb(
      glbOf({
        'outer shell': [
          triangle(0, 'cornea front'),
          { ...triangle(-3, 'sclera outer'), occlusion },
        ],
        iris: IRIS,
        lens: LENS,
        'medial rectus': { ...triangle(-10, 'extraocular muscle'), uvs: [0, 0, 0.5, 0, 1, 1] },
      }),
    );
    expect([...geometry.sclera.occlusion!]).toEqual(occlusion.map(Math.fround));
    expect(geometry.surfaces.muscles[0]!.occlusion).toBeNull();
    expect([...surfaceOcclusion([geometry.surfaces.muscles[0]!, geometry.sclera])]).toEqual([
      1,
      1,
      1,
      1,
      1,
      1,
      ...occlusion.map(Math.fround),
    ]);
  });

  it('names what it could not find', () => {
    expect(() => parseEyeGlb(glbOf({ 'outer shell': triangle(0, 'cornea front') }))).toThrow(
      /sclera outer/,
    );
    expect(() => parseEyeGlb(glbOf({ 'cornea front': triangle(0) }))).toThrow(/cornea front/);
  });
});
