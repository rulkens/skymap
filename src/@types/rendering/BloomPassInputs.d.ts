import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { FilmSettings } from '../settings/FilmSettings';
import type { BloomFilmDef } from './BloomFilmDef';
import type { Ready } from './Ready';

/**
 * BloomPassInputs — what `encodeBloom` needs, beside the bloom renderer, as plain values: the app's frame
 * (`runBloom`) and the eye bench each fill it from their own targets. Targets
 * are named as the app's rows: `hdr`, `bloom0`..`bloom4`, and with the film look
 * on `streak0`/`streak1`, `veil0`/`veil1`.
 */
export type BloomPassInputs = {
  /** The streak and veil passes; null unless the look turns one of them on. */
  readonly filmPasses: Ready<BloomFilmDef> | null;
  readonly viewOf: (target: string) => GPUTextureView;
  readonly clearOf: (target: string) => GPUColor;
  /** `1 / the target's allocated pixel size`, per axis. */
  readonly texelOf: (target: string) => Vec2;
  /** Raw HDR, before exposure: bloom reads the scene ahead of the tone map. */
  readonly threshold: number;
  readonly strength: number;
  readonly film: FilmSettings;
  /** One span: begin rides the bright pass, end the bloom fold. */
  readonly timestamps: GPURenderPassTimestampWrites | undefined;
};
