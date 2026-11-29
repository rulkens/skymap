import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { CellMeshOf } from '../../../@types/anatomy/CellMeshOf';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import type { CellGeometry } from '../../../@types/cell/CellGeometry';
import { CELL_ASSETS } from '../../cell/data/cellAssets.constant';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { buildTriangleBvh } from '../../utils/mesh/buildTriangleBvh';
import { meshComponents } from '../../utils/mesh/meshComponents';
import { CELL_LABEL_PARTS } from '../data/cellLabelParts.constant';
import { CELL_LABELS } from '../data/cellLabels.constant';
import { boundingSphereOf } from './boundingSphereOf';
import { pieceVertices } from './pieceVertices';

/** A loaded cell file's labels, once at load: each row's candidates, a tree per opaque part for
 * the sight lines, and for the chain the floor the eye's retina keeps under it: its deepest
 * vertex from the eye centre, the outer segment's tip, which the bake lays on the pigment epithelium. */
export function buildCellLabelSet(geometry: CellGeometry, asset: CellAssetId): CellLabelSet {
  const { parts, placement } = CELL_ASSETS[asset];
  const meshes = new Map<string, CellRoleMesh>();
  const meshOf: CellMeshOf = (role) => {
    const partId = CELL_LABEL_PARTS[asset][role];
    const mesh = partId === undefined ? undefined : geometry[partId];
    if (partId === undefined || mesh === undefined) return null;
    let part = meshes.get(partId);
    if (part === undefined) {
      part = { partId, mesh, components: meshComponents(mesh.indices, mesh.positions.length / 3) };
      meshes.set(partId, part);
    }
    return part;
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
  const membrane = meshOf('membrane');
  return {
    anchors: CELL_LABELS.map((label) => label.anchors(meshOf)),
    bodies: CELL_LABELS.map(({ bodyOf }) => {
      const body = (bodyOf ?? []).flatMap((role) => meshOf(role) ?? []);
      return body.length === 0
        ? null
        : boundingSphereOf(body.map((part) => ({ part, vertices: pieceVertices(part, null) })));
    }),
    occluders,
    body:
      membrane === null
        ? null
        : boundingSphereOf([{ part: membrane, vertices: pieceVertices(membrane, null) }]),
    placement,
    floorRadiusMm,
  };
}
