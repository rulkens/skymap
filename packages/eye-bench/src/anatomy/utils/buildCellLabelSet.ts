import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { CellMeshOf } from '../../../@types/anatomy/CellMeshOf';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellGeometry } from '../../../../../src/layers/retinalCells/chain/@types/CellGeometry';
import type { BoundingSphere } from '../../../@types/mesh/BoundingSphere';
import type { CellMeshId } from '../../../../../src/layers/retinalCells/chain/@types/CellMeshId';
import { CELL_ASSETS } from '../../../../../src/layers/retinalCells/chain/data/cellAssets.constant';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { buildTriangleBvh } from '../../utils/mesh/buildTriangleBvh';
import { meshComponents } from '../../../../../src/utils/mesh/meshComponents';
import { CELL_LABELS } from '../data/cellLabels.constant';
import { boundingSphereOf } from './boundingSphereOf';
import { pieceVertices } from './pieceVertices';

/** A loaded cell file's labels, once at load: each row's candidates, a tree per opaque part for
 * the sight lines, each cell's body, and for the chain the floor the eye's retina keeps under it:
 * its deepest vertex from the eye centre, the outer segment's tip, which the bake lays on the
 * pigment epithelium. The file's geometry is keyed by part tree id, as the labels name parts. */
export function buildCellLabelSet(geometry: CellGeometry, asset: CellAssetId): CellLabelSet {
  const { parts, placement, windowPathUm } = CELL_ASSETS[asset];
  const meshes = new Map<string, CellRoleMesh>();
  const meshOf: CellMeshOf = (partId) => {
    const mesh = geometry[partId];
    if (mesh === undefined) return null;
    let part = meshes.get(partId);
    if (part === undefined) {
      part = { partId, mesh, components: meshComponents(mesh.indices, mesh.positions.length / 3) };
      meshes.set(partId, part);
    }
    return part;
  };
  const sphereOf = (body: readonly CellMeshId[]): BoundingSphere | null => {
    const found = body.flatMap((part) => meshOf(part) ?? []);
    return found.length === 0
      ? null
      : boundingSphereOf(found.map((part) => ({ part, vertices: pieceVertices(part, null) })));
  };
  const occluders = parts.flatMap((part) => {
    const mesh = geometry[part.id];
    return part.look === 'tissue' && mesh !== undefined
      ? [{ partId: part.id, bvh: buildTriangleBvh(mesh.positions, mesh.indices) }]
      : [];
  });
  let floorRadiusMm: number | null = null;
  if (placement !== null) {
    const [r0, r1, r2] = placement;
    let deepest = 0;
    for (const mesh of Object.values(geometry)) {
      const p = mesh.positions;
      for (let i = 0; i + 2 < p.length; i += 3) {
        const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
        deepest = Math.max(
          deepest,
          Math.hypot(
            r0[0] * x + r0[1] * y + r0[2] * z + r0[3] - EYE_CENTRE_MM[0],
            r1[0] * x + r1[1] * y + r1[2] * z + r1[3] - EYE_CENTRE_MM[1],
            r2[0] * x + r2[1] * y + r2[2] * z + r2[3] - EYE_CENTRE_MM[2],
          ),
        );
      }
    }
    floorRadiusMm = deepest;
  }
  // The labels share each body's list, so one entry per cell.
  const bodyLists = [...new Set(CELL_LABELS.flatMap(({ bodyOf }) => (bodyOf ? [bodyOf] : [])))];
  return {
    anchors: CELL_LABELS.map((label) => label.anchors(meshOf, windowPathUm ?? null)),
    bodies: CELL_LABELS.map(({ bodyOf }) => sphereOf(bodyOf ?? [])),
    occluders,
    cellBodies: bodyLists.flatMap((body) => {
      const sphere = sphereOf(body);
      return sphere === null ? [] : [{ parts: body, sphere }];
    }),
    placement,
    floorRadiusMm,
  };
}
