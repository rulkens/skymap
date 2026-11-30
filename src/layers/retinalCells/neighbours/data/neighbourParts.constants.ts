import type { NeighbourPart } from '../@types/NeighbourPart';
import { CELL_ASSETS } from '../../chain/data/cellAssets.constant';
import placement from '../../chain/data/chainPlacement.json';

/** The chain's neighbours file (bakeChainNeighbours.py writes it): local only, as the chain's. */
export const NEIGHBOURS_GLB_PATH = 'eye/cells/ganglion-neighbours.glb';
export const NEIGHBOURS_BAKE_SCRIPT = 'packages/eye-bench/scripts/cells/runCandidate.py';

const chainColour = (id: string) => CELL_ASSETS.chain.parts.find((part) => part.id === id)!.colour;

/** A ghost node's cell type, read off its name's end (`neighbourCones`, `farNeighbourBipolars`, ...),
 * and the chain part whose colour it takes. */
const COLOUR_PART_OF_TYPE: Readonly<Record<string, string>> = {
  Cones: 'pedicle',
  Bipolars: 'bipolar',
  Ganglions: 'membrane',
};

/** NEIGHBOUR_PARTS — the neighbours file's parts, one per cell type per ring look, the nodes the
 * published bake wrote (`chainPlacement.json`), each in the chain's colour for that type, swatch and
 * all, so a ghost's outline still tells what the cell does. Its rim-only look is ghostFragment.wesl's;
 * a faint film, grey or in these colours, laid a veil over the chain wherever a neighbour soma sat in
 * front of it (2026-11-29 shots). */
export const NEIGHBOUR_PARTS: readonly NeighbourPart[] = placement.neighbourNodes.map((node) => ({
  id: node,
  node,
  colour: chainColour(COLOUR_PART_OF_TYPE[/(Cones|Bipolars|Ganglions)$/.exec(node)![1]!]!),
  tone: 'piece',
  far: node.startsWith('far'),
}));

/** A far ring's ghost colour as a share of its near ring's, on linear rgb, so the crowd thins
 * outward. A colour only: the ghost's cover is unchanged, so much below 0.3 its rim turns darker
 * than what it lies over (0.15 shot dark grey outlines, 2026-11-30). */
export const FAR_NEIGHBOUR_FAINTNESS = 0.3;

/** The colours far ghosts draw in, each given a faint palette slot (createCellRenderer). */
export const FAR_NEIGHBOUR_COLOURS = [
  ...new Set(NEIGHBOUR_PARTS.filter((part) => part.far).map((part) => part.colour)),
];
