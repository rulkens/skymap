/**
 * encodeBloom — the bloom sub-pipeline as ONE strictly ordered pass sequence (§6 of
 * the 2026-11-13 film-look spec). The pyramid
 * REUSES targets (`bloom0`..`bloom3` each host a producer and an additive fold),
 * which the generic frame executor cannot express: it would fire an upsample at
 * its target's downsample step and read a coarser level before this frame's
 * clear, ramping the frame toward white. So every pass here reads a level
 * written EARLIER in this sequence, and this sequence owns its own clears.
 * One timing span covers it: begin on the bright pass, end on the bloom fold,
 * which is therefore always the last pass.
 */

import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { EncodeFn } from '../../../../../../@types/rendering/EncodeFn';
import type { BloomPassInputs } from '../../../../../../@types/rendering/BloomPassInputs';
import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import {
  BLOOM_LEVELS,
  STREAK_FALLOFF_TEXELS,
  STREAK_STRIDES,
} from '../../../../../../data/bloomConstants';
import { DEFAULT_BLOOM_CAP } from '../../../../../../data/defaults';
import { drawBloomBand } from '../draw/drawBloomBand';
import { drawBloomBright } from '../draw/drawBloomBright';
import { drawBloomDownsample } from '../draw/drawBloomDownsample';
import { drawBloomFold } from '../draw/drawBloomFold';
import { drawBloomStreak } from '../draw/drawBloomStreak';
import { drawBloomUpsample } from '../draw/drawBloomUpsample';
import { drawBloomVeil } from '../draw/drawBloomVeil';
import { filmStreakOn } from '../../../../../../utils/film/filmStreakOn';
import { filmVeilOn } from '../../../../../../utils/film/filmVeilOn';

export const encodeBloom: EncodeFn<BloomDef, [inputs: BloomPassInputs]> = (
  encoder,
  bloom,
  inputs,
) => {
  const { filmPasses, viewOf, clearOf, texelOf, threshold, strength, film, timestamps } = inputs;
  const { glow } = film;
  const cap = film.enabled ? glow.cap : DEFAULT_BLOOM_CAP;
  const squeeze = film.enabled ? film.grade.squeeze : 1;
  const squeezedTexel = (src: string): Vec2 => {
    const [x, y] = texelOf(src);
    return [x * squeeze, y];
  };

  const open = (
    target: string,
    loadOp: 'clear' | 'load',
    timestampWrites?: GPURenderPassTimestampWrites,
  ): GPURenderPassEncoder => {
    const view = viewOf(target);
    const colorAttachment: GPURenderPassColorAttachment =
      loadOp === 'clear'
        ? { view, loadOp: 'clear', clearValue: clearOf(target), storeOp: 'store' }
        : { view, loadOp: 'load', storeOp: 'store' };
    return encoder.beginRenderPass({
      label: `bloom-${target}`,
      colorAttachments: [colorAttachment],
      ...(timestampWrites ? { timestampWrites } : {}),
    });
  };

  const beginWrites = timestamps
    ? {
        querySet: timestamps.querySet,
        beginningOfPassWriteIndex: timestamps.beginningOfPassWriteIndex,
      }
    : undefined;
  const endWrites = timestamps
    ? { querySet: timestamps.querySet, endOfPassWriteIndex: timestamps.endOfPassWriteIndex }
    : undefined;

  const brightPass = open('bloom0', 'clear', beginWrites);
  drawBloomBright(brightPass, bloom, viewOf('hdr'), {
    threshold,
    cap,
    capFloor: DEFAULT_BLOOM_CAP,
  });
  brightPass.end();

  // Karis only on level 1, the read off the raw bloom0 where fireflies live.
  for (let level = 1; level < BLOOM_LEVELS; level++) {
    const src = `bloom${level - 1}`;
    const pass = open(`bloom${level}`, 'clear');
    drawBloomDownsample(pass, bloom, viewOf(src), level, squeezedTexel(src), level === 1);
    pass.end();
  }

  // The streak seeds from bloom1 − upsample(bloom2) before the upsample folds
  // land on either: quarter-res like the streak targets (spec D9), and a
  // band-pass so a uniform disc cancels and only detail smears (D10). It then
  // ping-pongs streak0 → streak1 → streak0 → streak1.
  const streakOn = filmStreakOn(film);
  if (streakOn) {
    // `filmPasses` is non-null whenever the look turns streak or veil on (`readyBloom`).
    const seed = open('streak0', 'clear');
    drawBloomBand(seed, filmPasses!, viewOf('bloom1'), viewOf('bloom2'), squeezedTexel('bloom2'));
    seed.end();
    for (const iteration of [0, 1, 2] as const) {
      const src = `streak${iteration % 2}`;
      const pass = open(`streak${(iteration + 1) % 2}`, 'clear');
      drawBloomStreak(pass, filmPasses!, viewOf(src), iteration, {
        texel: texelOf(src)[0],
        stride: STREAK_STRIDES[iteration],
        threshold: iteration === 0 ? glow.streakThreshold : 0,
        falloff: glow.streakLength * STREAK_FALLOFF_TEXELS,
        tint: glow.streakTint,
      });
      pass.end();
    }
  }

  for (let level = BLOOM_LEVELS - 2; level >= 0; level--) {
    const src = `bloom${level + 1}`;
    const pass = open(`bloom${level}`, 'load');
    drawBloomUpsample(pass, bloom, viewOf(src), level, squeezedTexel(src));
    pass.end();
  }

  if (filmVeilOn(film)) {
    const blurX = open('veil0', 'clear');
    drawBloomVeil(blurX, filmPasses!, viewOf('bloom4'), 'x', texelOf('bloom4'));
    blurX.end();
    const blurY = open('veil1', 'clear');
    drawBloomVeil(blurY, filmPasses!, viewOf('veil0'), 'y', texelOf('veil0'));
    blurY.end();
    const veilFold = open('hdr', 'load');
    drawBloomFold(veilFold, bloom, viewOf('veil1'), 'veil', glow.veil);
    veilFold.end();
  }

  if (streakOn) {
    const streakFold = open('hdr', 'load');
    drawBloomFold(streakFold, bloom, viewOf('streak1'), 'streak', glow.streakStrength);
    streakFold.end();
  }

  // hdr already holds the composited scene: the caller places this sequence after
  // its scene reaches hdr and before the tone map.
  const foldPass = open('hdr', 'load', endWrites);
  drawBloomFold(foldPass, bloom, viewOf('bloom0'), 'bloom', strength);
  foldPass.end();
};
