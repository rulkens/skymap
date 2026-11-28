/**
 * The OCT band table and retinaLayers.wesl agree on the band count: the shader's outside code is
 * the count and it declares one colour override per band and channel, so a row added on one side
 * only would otherwise draw a band in another band's colour without an error.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EYE_RETINA_OCT_BANDS } from '../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaOctBands.constant';

const source = readFileSync(
  new URL('../../../../src/services/gpu/shaders/eye/retinaLayers.wesl', import.meta.url),
  'utf8',
);

it('retinaLayers.wesl has one band per table row', () => {
  expect(Number(/const OUTSIDE_BAND: u32 = (\d+)u;/.exec(source)?.[1])).toBe(
    EYE_RETINA_OCT_BANDS.length,
  );
  expect(source.match(/override BAND_\d_[RGB]: f32/g)).toHaveLength(
    3 * EYE_RETINA_OCT_BANDS.length,
  );
});
