/** The near nucleosome's mesh (retinalCells/chromatin/nucleosome.wesl makes its vertices from the
 * vertex index, `nucleosomeMeshIndices` its triangles): the DNA tube's rings along the wrap and the
 * sides of each, then the histone core's profile rings and the sides round it. Mirrored in the
 * shader (chromatinShader.parity.test.ts). */
export const NUCLEOSOME_TUBE_RINGS = 37;
export const NUCLEOSOME_TUBE_SIDES = 6;
export const NUCLEOSOME_CORE_RINGS = 8;
export const NUCLEOSOME_CORE_SIDES = 12;
