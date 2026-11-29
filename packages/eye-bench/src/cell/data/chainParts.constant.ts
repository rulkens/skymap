import type { CellPart } from '../../../@types/cell/CellPart';

/** The bipolar cell and the cone: hues apart from every ganglion colour (gold against the cream
 * cell, soft rose against the plum nucleus and the dense bodies' deeper pink). */
const BIPOLAR = '#D6AE3C';
const CONE = '#EEA2B4';

/** CHAIN_PARTS — ganglion-chain.glb's parts (bakeGanglionChain.py), a cone to the ganglion cell it
 * feeds through one bipolar cell. The ganglion's own parts look as in the cell scene (CELL_PARTS);
 * its membrane and dendrites meet edge to edge, so one shown without the other leaves a hole. */
export const CHAIN_PARTS = [
  {
    id: 'chainMembrane',
    label: 'Ganglion membrane',
    urlKey: 'cmembrane',
    node: 'ganglionMembrane',
    colour: '#EFE4D0',
    look: 'film',
  },
  {
    id: 'chainDendrites',
    label: 'Ganglion dendrites',
    urlKey: 'cdendrites',
    node: 'ganglionDendrites',
    colour: '#EFE4D0',
    look: 'tissue',
  },
  {
    id: 'chainNucleus',
    label: 'Nucleus',
    urlKey: 'cnucleus',
    node: 'ganglionNucleus',
    colour: '#84486A',
    look: 'tissue',
    chromatin: 'envelope',
  },
  {
    id: 'chainNucleolus',
    label: 'Nucleolus',
    urlKey: 'cnucleolus',
    node: 'ganglionNucleolus',
    colour: '#F5E0DC',
    look: 'tissue',
    chromatin: 'excluded',
  },
  {
    id: 'chainMitochondria',
    label: 'Mitochondria',
    urlKey: 'cmito',
    node: 'ganglionMitochondria',
    colour: '#E0913F',
    look: 'tissue',
  },
  {
    id: 'chainDenseBodies',
    label: 'Dense bodies',
    urlKey: 'cdense',
    node: 'ganglionDenseBodies',
    colour: '#EE78A8',
    look: 'tissue',
  },
  {
    id: 'chainBipolar',
    label: 'Bipolar cell',
    urlKey: 'cbipolar',
    node: 'bipolarCell',
    colour: BIPOLAR,
    look: 'tissue',
  },
  {
    id: 'chainConeFoot',
    label: 'Cone foot',
    urlKey: 'cconefoot',
    node: 'conePedicle',
    colour: CONE,
    look: 'tissue',
  },
  {
    id: 'chainConeFibre',
    label: 'Fibre',
    urlKey: 'cconefibre',
    node: 'coneFibre',
    colour: CONE,
    look: 'tissue',
    modelled: true,
  },
  {
    id: 'chainConeBody',
    label: 'Body',
    urlKey: 'cconebody',
    node: 'coneSoma',
    colour: CONE,
    look: 'tissue',
    modelled: true,
  },
  {
    id: 'chainInnerSegment',
    label: 'Inner segment',
    urlKey: 'cinner',
    node: 'coneInnerSegment',
    colour: CONE,
    look: 'tissue',
    modelled: true,
  },
  {
    id: 'chainOuterSegment',
    label: 'Outer segment',
    urlKey: 'couter',
    node: 'coneOuterSegment',
    colour: CONE,
    look: 'tissue',
    modelled: true,
  },
] as const satisfies readonly CellPart[];
