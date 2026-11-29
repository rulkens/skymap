import {
  NUCLEOSOME_CORE_RINGS,
  NUCLEOSOME_CORE_SIDES,
  NUCLEOSOME_TUBE_RINGS,
  NUCLEOSOME_TUBE_SIDES,
} from '../data/nucleosomeMesh.constants';

/** The near nucleosome's triangles over the vertices nucleosome.wesl makes from the vertex index:
 * the tube's rings, each closed round its sides and open at the two ends (where the linkers go
 * on), then the core's profile rings closed round the axis. The core's top and bottom rings sit on
 * the axis, so their quads fold to triangles; drawn with no culling, winding is free. */
export function nucleosomeMeshIndices(): Uint32Array {
  const indices: number[] = [];
  const band = (first: number, rings: number, sides: number) => {
    for (let ring = 0; ring + 1 < rings; ring++) {
      for (let side = 0; side < sides; side++) {
        const a = first + ring * sides + side;
        const b = first + ring * sides + ((side + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  };
  band(0, NUCLEOSOME_TUBE_RINGS, NUCLEOSOME_TUBE_SIDES);
  band(NUCLEOSOME_TUBE_RINGS * NUCLEOSOME_TUBE_SIDES, NUCLEOSOME_CORE_RINGS, NUCLEOSOME_CORE_SIDES);
  return Uint32Array.from(indices);
}
