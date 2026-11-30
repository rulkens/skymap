import {
  NUCLEOSOME_CORE_RINGS,
  NUCLEOSOME_CORE_SIDES,
  NUCLEOSOME_LINKER_RINGS,
  NUCLEOSOME_TUBE_SIDES,
  NUCLEOSOME_WRAP_RINGS,
} from '../data/nucleosomeMesh.constants';

/** The near nucleosome's triangles over the vertices nucleosome.wesl makes from the vertex index:
 * the linker DNA's rings and the wrap's, two bands each closed round its sides (the linker's last
 * ring repeats the wrap's first, turned to the linker's own sides), the core's profile rings closed
 * round the axis, then each wrap end's cap: its ring joined to the end ring and fanned to its pole.
 * The core's top and bottom rings sit on the axis, so their quads fold to triangles; drawn with no
 * culling, winding is free. */
export function nucleosomeMeshIndices(): Uint32Array {
  const sides = NUCLEOSOME_TUBE_SIDES;
  const indices: number[] = [];
  const quads = (ringA: number, ringB: number, count: number) => {
    for (let side = 0; side < count; side++) {
      const next = (side + 1) % count;
      indices.push(
        ringA + side,
        ringA + next,
        ringB + side,
        ringA + next,
        ringB + next,
        ringB + side,
      );
    }
  };
  const band = (first: number, rings: number, count: number) => {
    for (let ring = 0; ring + 1 < rings; ring++) {
      quads(first + ring * count, first + (ring + 1) * count, count);
    }
  };
  const wrapFirst = NUCLEOSOME_LINKER_RINGS * sides;
  const coreFirst = wrapFirst + NUCLEOSOME_WRAP_RINGS * sides;
  const capFirst = coreFirst + NUCLEOSOME_CORE_RINGS * NUCLEOSOME_CORE_SIDES;
  band(0, NUCLEOSOME_LINKER_RINGS, sides);
  band(wrapFirst, NUCLEOSOME_WRAP_RINGS, sides);
  band(coreFirst, NUCLEOSOME_CORE_RINGS, NUCLEOSOME_CORE_SIDES);
  [wrapFirst, wrapFirst + (NUCLEOSOME_WRAP_RINGS - 1) * sides].forEach((endRing, end) => {
    const ring = capFirst + end * (sides + 1);
    const pole = ring + sides;
    quads(endRing, ring, sides);
    for (let side = 0; side < sides; side++) {
      indices.push(ring + side, ring + ((side + 1) % sides), pole);
    }
  });
  return Uint32Array.from(indices);
}
