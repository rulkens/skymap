/** Which of the ganglion cell's processes the bench calls its axon, and so where "Dendrites" and the
 * bipolar cell's "Axon terminal" go. Candidate A's dendritic tree reaches farther from the nucleus
 * (71 µm down) than its axon (26 µm up), so only the direction tells them apart: +y, the vitreous. */
import { describe, expect, it } from 'vitest';
import type { CellMeshOf } from '../../../@types/anatomy/CellMeshOf';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import { CELL_LABELS } from '../../../src/anatomy/data/cellLabels.constant';
import { meshComponents } from '../../../../../src/utils/mesh/meshComponents';

const TETRAHEDRON = [0, 1, 2, 0, 1, 3, 1, 2, 3, 0, 2, 3];

/** One tetrahedron per piece, from its root at `root` y to a broad end at `tip` y (cell µm), its
 * normals pointing out of its centroid (anchors take only vertices facing out). */
const partOf = (partId: string, ...spans: (readonly [number, number])[]): CellRoleMesh => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const [root, tip] of spans) {
    const base = positions.length / 3;
    const corners = [0, root, 0, 1, tip, 0, -1, tip, 0, 0, tip, 1];
    const centroid = [0, (root + 3 * tip) / 4, 0.25];
    positions.push(...corners);
    normals.push(...corners.map((c, i) => c - centroid[i % 3]!));
    indices.push(...TETRAHEDRON.map((i) => i + base));
  }
  const mesh = {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    indices: Uint32Array.from(indices),
  };
  return { partId, mesh, components: meshComponents(mesh.indices, positions.length / 3) };
};

// Candidate A's shape: the dendritic tree from -10 to -71 µm, the axon from 13 to 26 µm, and the
// bipolar cell from its axon terminal among the tree's branches (-50 µm) down to the cone (-128 µm).
const PARTS: Partial<Record<string, CellRoleMesh>> = {
  dendrites: partOf('dendrites', [-10, -71], [13, 26]),
  bipolar: partOf('bipolar', [-128, -50]),
};
const meshOf: CellMeshOf = (part) => PARTS[part] ?? null;
const anchorsOf = (id: string) =>
  CELL_LABELS.find((label) => label.id === id)!.anchors(meshOf, null);

describe('CELL_LABELS on a ganglion cell whose dendrites reach farther than its axon', () => {
  it('names the process rising toward the vitreous the axon', () => {
    const anchors = anchorsOf('axon');
    expect(anchors.length).toBeGreaterThan(0);
    for (const { at } of anchors) expect(at[1]).toBeGreaterThan(0);
  });

  it('names the trunk descending toward the bipolar cell the dendrites', () => {
    const anchors = anchorsOf('dendrites');
    expect(anchors.length).toBeGreaterThan(0);
    for (const { at } of anchors) expect(at[1]).toBeLessThan(0);
  });

  it("puts the bipolar cell's axon terminal at its end among the dendrites", () => {
    const anchors = anchorsOf('axonTerminal');
    expect(anchors.length).toBeGreaterThan(0);
    for (const { at } of anchors) expect(at[1]).toBe(-50);
  });
});
