import { describe, expect, it } from 'vitest';
import { parseEyeGlb } from '../../../../../src/layers/eye/globe/load/parseEyeGlb';

const FLOAT = 5126;
const USHORT = 5123;

/** A GLB the way `whole_eye.py` writes one: named nodes, one primitive each, one buffer. */
function glbOf(
  meshes: Record<string, { positions: number[]; normals: number[]; indices: number[] }>,
): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  let binLength = 0;
  const bufferViews: { byteOffset: number }[] = [];
  const accessors: { bufferView: number; componentType: number; count: number; type: string }[] =
    [];
  const add = (bytes: Uint8Array, componentType: number, count: number, type: string): number => {
    bufferViews.push({ byteOffset: binLength });
    chunks.push(bytes);
    // Every view starts 4-aligned, as in the exporter's file.
    binLength += Math.ceil(bytes.byteLength / 4) * 4;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count, type });
    return accessors.length - 1;
  };
  const names = Object.keys(meshes);
  const doc = {
    nodes: names.map((name, mesh) => ({ name, mesh })),
    meshes: names.map((name) => {
      const { positions, normals, indices } = meshes[name]!;
      const position = add(
        new Uint8Array(Float32Array.from(positions).buffer),
        FLOAT,
        positions.length / 3,
        'VEC3',
      );
      const normal = add(
        new Uint8Array(Float32Array.from(normals).buffer),
        FLOAT,
        normals.length / 3,
        'VEC3',
      );
      const index = add(
        new Uint8Array(Uint16Array.from(indices).buffer),
        USHORT,
        indices.length,
        'SCALAR',
      );
      return {
        primitives: [{ attributes: { POSITION: position, NORMAL: normal }, indices: index }],
      };
    }),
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

const triangle = (z: number) => ({
  positions: [0, 0, z, 1, 0, z, 0, 1, z],
  normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
  indices: [0, 1, 2],
});

describe('parseEyeGlb', () => {
  it('picks the cornea and sclera by node name and widens their indices', () => {
    const geometry = parseEyeGlb(
      glbOf({
        'sclera outer': triangle(-3),
        // A 3-index uint16 view leaves the next view 2 bytes of padding to skip.
        // The flat front at 3.5 mm, then three margin vertices on a 0.2 mm circle round (2.2, -4.3).
        iris: {
          ...triangle(-4),
          positions: [
            3.5, 0, -4.1, 0, 3.5, -4.1, -3.5, 0, -4.1, 2, 0, -4.3, 0, 2.06, -4.44, 2.06, 0, -4.16,
          ],
        },
        // Two front vertices fix the lens front sphere; the third is its back.
        lens: { ...triangle(-5), positions: [0, 0, -4.25, 1, 0, -4.3, 0, 0, -8] },
        'cornea front': triangle(0),
      }),
    );
    expect([...geometry.cornea.positions]).toEqual(triangle(0).positions);
    expect([...geometry.sclera.positions]).toEqual(triangle(-3).positions);
    expect(geometry.cornea.indices).toBeInstanceOf(Uint32Array);
    expect([...geometry.sclera.indices]).toEqual([0, 1, 2]);
    expect(geometry.irisProfileZ[15]).toBeCloseTo(-4.1, 5);
    expect(geometry.irisRootRadiusMm).toBeCloseTo(3.5, 5);
    expect(geometry.irisMargin.centreZMm).toBeCloseTo(-4.3, 2);
    expect(geometry.lensFront.centreZMm + geometry.lensFront.radiusMm).toBeCloseTo(-4.25, 2);
  });

  it('names the node it could not find', () => {
    expect(() => parseEyeGlb(glbOf({ 'cornea front': triangle(0) }))).toThrow(/sclera outer/);
  });
});
