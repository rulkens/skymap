import type { GalaxyStructure } from '../../../src/@types/galaxy/GalaxyStructure';

/**
 * `data/seeds/galaxy_structures/<id>.json`: the owner's structure of one galaxy. Its arms and
 * centre are a `GalaxyStructure`, radius 1 the radius of `disc`; a part left out: the owner has not
 * said, so the tracer's stands.
 */
export type GalaxyAnnotation = Partial<GalaxyStructure> & {
  readonly version: 3;
  readonly id: string;
  /** The image and disc the work was done on, in that image's pixels. */
  readonly disc: {
    readonly sourceWidth: number;
    readonly sourceHeight: number;
    readonly centerPx: readonly [number, number];
    readonly radiusPx: number;
    /** Major axis from +x toward +y (down), degrees. */
    readonly paDeg: number;
    readonly axisRatio: number;
    /** Drawn in the trace view, for a galaxy whose recipe has no disk. */
    readonly drawn?: true;
  };
  /** Trace disc plane to image disc plane: turn by `rotationDeg`, then scale. */
  readonly alignment: { readonly rotationDeg: number; readonly scale: number };
  /** The tracer whose curves the work started from; null when there was none. */
  readonly tracer: string | null;
  /** The owner has finished this galaxy: the generator trains on these only. */
  readonly done?: true;
};
