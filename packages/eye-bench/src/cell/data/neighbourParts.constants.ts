import type { NeighbourLook } from '../../../@types/cell/NeighbourLook';
import type { NeighbourPart } from '../../../@types/cell/NeighbourPart';

/** The chain's neighbours file (bakeChainNeighbours.py writes it): local only, as the chain's. */
export const NEIGHBOURS_GLB_PATH = 'eye/cells/ganglion-neighbours.glb';
export const NEIGHBOURS_BAKE_SCRIPT = 'packages/eye-bench/scripts/bakeChainNeighbours.py';

/** NEIGHBOUR_PARTS — the neighbours file's parts, one per cell type over the four chains, in the
 * chain's hues (CHAIN_PARTS) greyed most of the way, so the type still tells at the outline. */
export const NEIGHBOUR_PARTS: readonly NeighbourPart[] = [
  { id: 'neighbourCones', node: 'neighbourCones', colour: '#9C8CBF' },
  { id: 'neighbourBipolars', node: 'neighbourBipolars', colour: '#7FA892' },
  { id: 'neighbourGanglions', node: 'neighbourGanglions', colour: '#AEB6BE' },
];

/** NEIGHBOUR_LOOK — a rim-only ghost: clear head-on, so a neighbour in front of the chain never
 * veils it, its outline a third opaque at the silhouette, no reflection, so no glint competes [M].
 * Tried and passed over (2026-11-29 shots): a faint film, `{ headOnCover: 0.025, reflection: 0.3,
 * rimPower: 0 }`, all parts '#BFB8AE', and the same film at 0.03 in the hues above: both lay a
 * grey veil over the chain when a neighbour soma sits between it and the camera. */
export const NEIGHBOUR_LOOK: NeighbourLook = { headOnCover: 0.35, reflection: 0, rimPower: 3 };
