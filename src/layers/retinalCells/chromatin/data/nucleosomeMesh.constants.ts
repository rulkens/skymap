/** The near nucleosome's mesh (retinalCells/chromatin/nucleosome.wesl makes its vertices from the
 * vertex index, `nucleosomeMeshIndices` its triangles): the incoming linker DNA's rings, the wrap's
 * rings and the sides of each (even, so a ring turned half round is the same ring), the histone
 * core's profile rings and the sides round it, then a cap of one ring and a pole on each wrap end.
 * Mirrored in the shader
 * (chromatinShader.parity.test.ts). */
export const NUCLEOSOME_LINKER_RINGS = 8;
export const NUCLEOSOME_WRAP_RINGS = 37;
export const NUCLEOSOME_TUBE_SIDES = 8;
export const NUCLEOSOME_CORE_RINGS = 8;
export const NUCLEOSOME_CORE_SIDES = 12;
