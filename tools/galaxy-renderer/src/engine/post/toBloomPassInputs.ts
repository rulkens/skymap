/**
 * toBloomPassInputs — fills the app's `encodeBloom` from this tool's targets.
 * The tool hosts no film look, so only `hdr` and `bloom0`..`bloom4` exist and
 * `DEFAULT_FILM` (off) keeps `encodeBloom` from asking for streak or veil rows.
 * `bloomMips` is read per call, never captured: a resize reallocates them.
 */
import type { BloomPassInputs } from '../../../../../src/@types/rendering/BloomPassInputs';
import type { BloomDef } from '../../../../../src/@types/rendering/BloomDef';
import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { GalaxyRenderTargets } from '../../../@types/engine/GalaxyRenderTargets';
import { DEFAULT_FILM } from '../../../../../src/data/film/filmDefaults';

const TRANSPARENT_BLACK = { r: 0, g: 0, b: 0, a: 0 };

export function toBloomPassInputs(
  bloom: Ready<BloomDef>,
  targets: GalaxyRenderTargets,
  settings: {
    readonly threshold: number;
    readonly strength: number;
    readonly timestamps: GPURenderPassTimestampWrites | undefined;
  },
): BloomPassInputs {
  const levelOf = (id: string): number => {
    const level = /^bloom(\d+)$/.exec(id)?.[1];
    if (level === undefined) throw new Error(`galaxy-renderer: no bloom target '${id}'`);
    return Number(level);
  };
  return {
    renderers: { bloom, film: null },
    viewOf: (id) =>
      id === 'hdr' ? targets.sceneTex.createView() : targets.bloomMips[levelOf(id)]!.createView(),
    clearOf: () => TRANSPARENT_BLACK,
    texelOf: (id) => targets.bloomTexelSize(levelOf(id)),
    film: DEFAULT_FILM,
    ...settings,
  };
}
