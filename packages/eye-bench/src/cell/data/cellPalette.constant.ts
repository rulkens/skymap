import { CHROMATIN_COLOUR } from '../../chromatin/data/chromatinLook.constants';

/** CELL_PALETTE — the "tissue" palette's defaults, sRGB `#RRGGBB` upper case (the Blender scene's):
 * a warm cream cell, the nucleolus a pale pink against the plum nuclear envelope; the bipolar cell
 * an ochre and the cone a burnt orange, apart from the ganglion's cream. The cell scene and the
 * chain share the ganglion's
 * colours; the five cone parts share one. The chromatin's is the nucleus's fill. */
export const CELL_PALETTE = {
  membraneColour: '#EFE4D0',
  dendritesColour: '#EFE4D0',
  envelopeColour: '#84486A',
  nucleolusColour: '#F5E0DC',
  mitochondriaColour: '#E0913F',
  denseBodiesColour: '#EE78A8',
  bipolarColour: '#CE9E5A',
  coneColour: '#D76C33',
  chromatinColour: CHROMATIN_COLOUR,
} as const satisfies Record<string, `#${string}`>;
