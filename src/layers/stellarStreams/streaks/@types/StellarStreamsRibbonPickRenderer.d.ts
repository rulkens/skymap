import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StellarStreamsRibbonPickDef } from './StellarStreamsRibbonPickDef';

/**
 * The streams' pick: static ribbons along each stream's centreline, one instanced quad per
 * segment, stamped into the NEAR0 pick target (r32uint, no blend, depth-tested). It draws with
 * `drawStellarStreamsRibbons` and takes the meta through `uploadStellarStreamRibbons` /
 * `clearStellarStreamRibbons`.
 */
export type StellarStreamsRibbonPickRenderer = Renderer<StellarStreamsRibbonPickDef>;
