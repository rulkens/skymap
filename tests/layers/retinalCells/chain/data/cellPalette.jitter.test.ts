/**
 * tone.wesl jitters each piece's colour in OKLCH. The surface study's rule keeps a part reading as
 * itself: the largest shift a tone can make stays under half the colour distance to any part it
 * touches. A wider jitter in the shader, or a default colour moved toward a neighbour, fails here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { hexToLinearRgb } from '../../../../../src/utils/color/hexToLinearRgb';
import type { CellColourId } from '../../../../../src/layers/retinalCells/chain/@types/CellColourId';
import { CELL_PALETTE } from '../../../../../src/layers/retinalCells/chain/data/cellPalette.constant';

const TONE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/retinalCells/cell/tone.wesl'),
  'utf-8',
);
const constant = (name: string): number =>
  Number(TONE.match(new RegExp(`const ${name}: f32 = ([0-9.]+);`))![1]);

type Lab = [number, number, number];
const oklab = (hex: string): Lab => {
  const [r, g, b] = hexToLinearRgb(hex as `#${string}`);
  const lms = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt) as Lab;
  return [
    0.2104542553 * lms[0] + 0.793617785 * lms[1] - 0.0040720468 * lms[2],
    1.9779984951 * lms[0] - 2.428592205 * lms[1] + 0.4505937099 * lms[2],
    0.0259040371 * lms[0] + 0.7827717662 * lms[1] - 0.808675766 * lms[2],
  ];
};
const distance = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const colourOf = (id: string) => CELL_PALETTE[id as CellColourId];

/** The farthest a tone at its corners (each channel ±1) moves `hex`, ΔE_ok. */
const largestJitter = (hex: string): number => {
  const lab = oklab(hex);
  const corners = [-1, 1].flatMap((l) => [-1, 1].flatMap((c) => [-1, 1].map((h) => [l, c, h])));
  return Math.max(
    ...corners.map(([l, c, h]) => {
      const turn = constant('HUE_JITTER_RAD') * h!;
      const scale = 1 + constant('CHROMA_JITTER') * c!;
      const a = scale * (Math.cos(turn) * lab[1] - Math.sin(turn) * lab[2]);
      const b = scale * (Math.sin(turn) * lab[1] + Math.cos(turn) * lab[2]);
      return distance(lab, [lab[0] + constant('LIGHTNESS_JITTER') * l!, a, b]);
    }),
  );
};

// The parts that touch, as pairs of palette ids, and whether each side is toned (the nucleus is not).
const TOUCHING: [string, string][] = [
  ['mitochondriaColour', 'denseBodiesColour'],
  ['mitochondriaColour', 'envelopeColour'],
  ['denseBodiesColour', 'envelopeColour'],
  ['bipolarColour', 'coneColour'],
  ['bipolarColour', 'dendritesColour'],
];
const UNTONED = new Set(['envelopeColour']);

it('keeps every tone under half the distance to the parts it touches', () => {
  for (const [first, second] of TOUCHING) {
    const gap = distance(oklab(colourOf(first)), oklab(colourOf(second)));
    for (const id of [first, second]) {
      if (UNTONED.has(id)) continue;
      expect(largestJitter(colourOf(id)), `${id} against ${first}/${second}`).toBeLessThan(gap / 2);
    }
  }
});
