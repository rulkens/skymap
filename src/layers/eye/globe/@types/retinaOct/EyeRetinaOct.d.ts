import type { VolumePyramidFormat } from '../../../../../@types/data/volume/VolumePyramidFormat';
import type { EyeRetinaOctLevelFile } from './EyeRetinaOctLevelFile';

/** `eye/retina-oct.json`, written by tools/eye/bakeRetinaOct.ts: how to place and decode the
 *  retina's OCT layers (`layers.file`) and its flattened cross-section volume (`volume.levels`). */
export type EyeRetinaOct = {
  readonly subject: number;
  readonly eye: 'OD';
  readonly source: string;
  readonly registration: string;
  readonly orientation: { readonly x: string; readonly y: string; readonly depth: string };
  readonly umPerPx: number;
  readonly umPerRow: number;
  readonly scanRows: number;
  /** Pit centre (x = A-scan, y = B-scan px) on the layer grid: the retina relief bake's own. */
  readonly pitCentrePx: readonly [number, number];
  readonly layers: {
    readonly file: string;
    readonly width: number;
    readonly height: number;
    readonly names: readonly string[];
    readonly namesNote: string;
    readonly codesPerRow: number;
    readonly decode: string;
  };
  readonly volume: {
    readonly dims: readonly [number, number, number];
    readonly originPx: readonly [number, number];
    readonly voxelUm: readonly [number, number, number];
    readonly extentMm: readonly [number, number, number];
    readonly bmFlatRow: number;
    readonly unflatten: string;
    readonly value: string;
    readonly valueRange: readonly [number, number];
    readonly vitreousCode: number;
    readonly denoise: string;
    readonly levels: readonly {
      readonly dims: readonly [number, number, number];
      readonly files: Readonly<Record<VolumePyramidFormat, EyeRetinaOctLevelFile>>;
    }[];
  };
};
