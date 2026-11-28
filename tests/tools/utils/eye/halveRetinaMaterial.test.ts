/**
 * Alpha is the vessels' optical depth: a resize that premultiplied would zero the albedo under
 * every vessel-free texel (alpha 0), and a byte-space mean darkens every albedo edge.
 */
import { expect, it } from 'vitest';

import { halveRetinaMaterial } from '../../../../tools/utils/eye/halveRetinaMaterial';

it('keeps RGB under alpha 0, averages alpha as data and RGB in linear light', () => {
  // One 2x2 block: two black texels, two white; alpha 0, 0, 100, 200.
  const block = Uint8Array.from([0, 0, 0, 0, 255, 255, 255, 0, 0, 0, 0, 100, 255, 255, 255, 200]);
  const out = halveRetinaMaterial(block, 2);
  // Linear mean 0.5 is sRGB byte 188; a byte mean would give 128.
  expect([...out]).toEqual([188, 188, 188, 75]);
});
