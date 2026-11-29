import type { NeighbourPart } from '../../../@types/cell/NeighbourPart';
import { CHAIN_PARTS } from './chainParts.constant';

/** The chain's neighbours file (bakeChainNeighbours.py writes it): local only, as the chain's. */
export const NEIGHBOURS_GLB_PATH = 'eye/cells/ganglion-neighbours.glb';
export const NEIGHBOURS_BAKE_SCRIPT = 'packages/eye-bench/scripts/bakeChainNeighbours.py';

const chainColour = (id: (typeof CHAIN_PARTS)[number]['id']) =>
  CHAIN_PARTS.find((part) => part.id === id)!.colour;

/** NEIGHBOUR_PARTS — the neighbours file's parts, one per cell type over the four chains, each in
 * the chain's colour for that type, swatch and all, so a ghost's outline still tells what the cell
 * does. Its rim-only look is ghostFragment.wesl's; a faint film, grey or in these colours, laid a veil over the chain
 * wherever a neighbour soma sat in front of it (2026-11-29 shots). */
export const NEIGHBOUR_PARTS: readonly NeighbourPart[] = [
  {
    id: 'neighbourCones',
    node: 'neighbourCones',
    colour: chainColour('chainConeFoot'),
    tone: 'piece',
  },
  {
    id: 'neighbourBipolars',
    node: 'neighbourBipolars',
    colour: chainColour('chainBipolar'),
    tone: 'piece',
  },
  {
    id: 'neighbourGanglions',
    node: 'neighbourGanglions',
    colour: chainColour('chainMembrane'),
    tone: 'piece',
  },
];
