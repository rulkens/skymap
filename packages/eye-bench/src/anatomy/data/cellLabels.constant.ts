import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellItem } from '../../../@types/anatomy/CellItem';
import type { CellLabel } from '../../../@types/anatomy/CellLabel';
import type { CellMeshId } from '../../../../../src/layers/retinalCells/chain/@types/CellMeshId';
import type { CellMeshOf as MeshOf } from '../../../@types/anatomy/CellMeshOf';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import { boundingSphereOf } from '../utils/boundingSphereOf';
import { exampleAnchorsOf } from '../utils/exampleAnchorsOf';
import { extremeAnchorsOf } from '../utils/extremeAnchorsOf';
import { ganglionAxonPiece } from '../utils/ganglionAxonPiece';
import { largestPiece } from '../utils/largestPiece';
import { pieceVertices } from '../utils/pieceVertices';
import { verticesNearPath } from '../utils/verticesNearPath';
import { verticesWithin } from '../utils/verticesWithin';
import { CHAIN_WINDOW_REACH } from '../../../../../src/layers/retinalCells/chain/data/chainWindowReach.constant';

// The window hides tissue whose sight line passes over `openMm` from its path, a stretch behind the
// path counting open / behind times over (tissueWindow.wesl); a point within `behindMm` of the path
// is under `openMm` by either measure, so no view puts tissue in front of it.
const WINDOW_SURE_UM = CHAIN_WINDOW_REACH.behindMm * 1000;

const allOf = (part: CellRoleMesh): CellItem => ({ part, vertices: pieceVertices(part, null) });

/** Each cell's body, which its parts' labels wait on: the ganglion's soma, the bipolar cell
 * whole (its mesh is one piece), and the cone proper without its long fibre and foot. */
const GANGLION: readonly CellMeshId[] = ['membrane'];
const BIPOLAR: readonly CellMeshId[] = ['bipolar'];
const CONE: readonly CellMeshId[] = ['coneBody', 'innerSegment', 'outerSegment'];
const CONE_PARTS: readonly CellMeshId[] = ['pedicle', 'coneFibre', ...CONE];

/** A whole part, or several as one thing (the cone). */
const whole =
  (...roles: CellMeshId[]) =>
  (meshOf: MeshOf): CellAnchor[] =>
    extremeAnchorsOf(roles.flatMap((role) => meshOf(role) ?? []).map(allOf));

/** The ganglion's dendrites: its processes' largest piece once the axon is set aside. */
const ganglionDendrites = (meshOf: MeshOf): CellItem | null => {
  const part = meshOf('dendrites');
  const piece = part === null ? null : largestPiece(part, ganglionAxonPiece(part));
  return part === null || piece === null ? null : { part, vertices: pieceVertices(part, piece) };
};

/** Where the bipolar cell reaches into the ganglion's dendrites' bounds: its axon terminal, the end
 * in the inner plexiform layer that passes the cone's signal on to them (its dendrites, the other
 * end, lie in the cone's pedicle). */
const bipolarTerminal = (meshOf: MeshOf): CellAnchor[] => {
  const part = meshOf('bipolar');
  const partner = ganglionDendrites(meshOf);
  if (part === null || partner === null) return [];
  return extremeAnchorsOf([{ part, vertices: verticesWithin(part, boundingSphereOf([partner])) }]);
};

/** The bipolar cell less its terminal: the terminal touches the ganglion cell, so a "Bipolar cell"
 * dot there would sit on the "Ganglion cell" one while the chain is small. */
const bipolarBody = (meshOf: MeshOf): CellAnchor[] => {
  const part = meshOf('bipolar');
  if (part === null) return [];
  const partner = ganglionDendrites(meshOf);
  const terminal = new Set(
    partner === null ? [] : verticesWithin(part, boundingSphereOf([partner])),
  );
  return extremeAnchorsOf([
    { part, vertices: pieceVertices(part, null).filter((v) => !terminal.has(v)) },
  ]);
};

/**
 * CELL_LABELS — the cells and cell parts the bench names, beside EYE_PARTS. A
 * row's anchors come from the loaded meshes only (no coordinates here), so a rebaked file is
 * labelled as it is. One example stands for the many mitochondria and dense bodies
 * (`exampleAnchorsOf`). The dense bodies are the bake's own find, not the dataset's: compact
 * electron-dark blobs 0.3 to 0.8 µm across in the cytoplasm, most likely lysosomes or lipofuscin.
 */
export const CELL_LABELS: readonly CellLabel[] = [
  {
    id: 'ganglionCell',
    name: 'Ganglion cell',
    // The membrane is a see-through film, seen from either side: the shortest leader then ends on
    // its outline, which reads as the cell. Sized as the whole cell, its processes with it.
    anchors: (meshOf) => {
      const cell = [meshOf('membrane'), meshOf('dendrites')].flatMap((part) => part ?? []);
      const { radius } = boundingSphereOf(cell.map(allOf));
      return whole('membrane')(meshOf).map((anchor) => ({
        ...anchor,
        anySide: true as const,
        radiusUm: radius,
      }));
    },
  },
  { id: 'nucleus', name: 'Nucleus', anchors: whole('envelope'), bodyOf: GANGLION },
  { id: 'nucleolus', name: 'Nucleolus', anchors: whole('nucleolus'), bodyOf: GANGLION },
  {
    id: 'mitochondrion',
    name: 'Mitochondrion',
    anchors: (meshOf) => {
      const part = meshOf('mitochondria');
      return part === null ? [] : exampleAnchorsOf(part);
    },
    bodyOf: GANGLION,
  },
  {
    id: 'denseBody',
    name: 'Dense body',
    anchors: (meshOf) => {
      const part = meshOf('denseBodies');
      return part === null ? [] : exampleAnchorsOf(part);
    },
    bodyOf: GANGLION,
  },
  {
    id: 'dendrites',
    name: 'Dendrites',
    anchors: (meshOf) => {
      const item = ganglionDendrites(meshOf);
      return item === null ? [] : extremeAnchorsOf([item]);
    },
    bodyOf: GANGLION,
  },
  {
    id: 'axon',
    name: 'Axon',
    // In the eye the axon wanders out of the retina's window, where the tissue hides it: only
    // its stretch the window shows from every side carries a dot (`WINDOW_SURE_UM`).
    anchors: (meshOf, windowPathUm) => {
      const part = meshOf('dendrites');
      if (part === null) return [];
      const axon = pieceVertices(part, ganglionAxonPiece(part));
      const vertices =
        windowPathUm === null ? axon : verticesNearPath(part, axon, windowPathUm, WINDOW_SURE_UM);
      return extremeAnchorsOf([{ part, vertices }]);
    },
    bodyOf: GANGLION,
  },
  { id: 'bipolarCell', name: 'Bipolar cell', anchors: bipolarBody },
  // No row for the bipolar's dendrites: they lie in the cone's pedicle, whose own name and the
  // cone's already crowd that spot, and a second "Dendrites" there would read as the ganglion's.
  {
    id: 'axonTerminal',
    name: 'Axon terminal',
    anchors: bipolarTerminal,
    bodyOf: BIPOLAR,
  },
  {
    id: 'cone',
    name: 'Cone',
    // Six a part, unbanded: a long fibre's hundreds would keep the layout trying neighbours of a
    // spot that does not fit, and each part's ends are enough to name the cell by. Not on the cell
    // body: its few vertices give the same six to "Cell body", so the two names shared one dot.
    anchors: (meshOf) =>
      extremeAnchorsOf(
        CONE_PARTS.filter((role) => role !== 'coneBody')
          .flatMap((role) => meshOf(role) ?? [])
          .map(allOf),
        false,
      ),
  },
  { id: 'outerSegment', name: 'Outer segment', anchors: whole('outerSegment'), bodyOf: CONE },
  { id: 'innerSegment', name: 'Inner segment', anchors: whole('innerSegment'), bodyOf: CONE },
  { id: 'coneBody', name: 'Cell body', anchors: whole('coneBody'), bodyOf: CONE },
  { id: 'coneFibre', name: 'Cone fibre', anchors: whole('coneFibre'), bodyOf: CONE },
  { id: 'pedicle', name: 'Pedicle', anchors: whole('pedicle'), bodyOf: CONE },
];
