import type { TraceEllipse } from '../../../@types/galaxyStructure/TraceEllipse';
import type { DiscGeometry } from '../../../famous-curator/@types/trace/DiscGeometry';
import type { GalaxyMorphology } from './GalaxyMorphology';

/**
 * What `findGalaxyDisc` read off a photo. `disc` is in photo pixels; `bar` is in
 * the found disc's plane, like the Trace view's (1 = `disc.radiusPx`).
 */
export type GalaxyDiscFinding = {
  readonly disc: DiscGeometry;
  /** Arccos of the axis ratio (thin disc), radians. */
  readonly inclination: number;
  /** 0..1: how well an ellipse describes the outer light. */
  readonly discConfidence: number;
  /** Brightest centre minus `disc.centerPx`, photo pixels; large for irregulars. */
  readonly nucleusOffsetPx: readonly [number, number];
  readonly type: GalaxyMorphology;
  /** 0..1 */
  readonly typeConfidence: number;
  /** The best bar candidate, or null where none can be measured; see `barConfidence`. */
  readonly bar: TraceEllipse | null;
  /** 0..1; above 0.5 the galaxy is taken as barred. */
  readonly barConfidence: number;
};
