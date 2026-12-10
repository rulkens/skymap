/**
 * The trace's decay factor d has one home, traceDecay.wesl. Frozen steps decay the trace once
 * per window and propagate divides its adds by powers of d, which is exact only while decay and
 * propagate draw the very same d per voxel: a second copy of the dither hash would drift
 * silently, into a trace that is merely a little wrong.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'src/services/gpu/shaders/mcpm');
const read = (file: string): string => readFileSync(join(DIR, file), 'utf-8');
const stripComments = (src: string): string => src.replace(/\/\/.*$/gm, '');

describe('trace decay factor (traceDecay.wesl ↔ decay.wesl, propagate.wesl)', () => {
  it('only traceDecay.wesl seeds the dither from the deposit or spells its range', () => {
    const owners = readdirSync(DIR)
      .filter((file) => file.endsWith('.wesl'))
      .filter((file) => /113\.0\s*\*|0\.985/.test(stripComments(read(file))));
    expect(owners).toEqual(['traceDecay.wesl']);
  });

  it.each(['decay.wesl', 'propagate.wesl'])(
    '%s takes d and its powers from traceDecay.wesl',
    (file) => {
      const src = read(file);
      expect(src).toContain('import package::mcpm::traceDecay::traceDecayFactor;');
      expect(src).toContain('import package::mcpm::traceDecay::traceDecayPower;');
    },
  );
});
