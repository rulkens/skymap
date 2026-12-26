import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AURORA_DEBUG_VIEWS } from '../../../../../src/layers/aurora/curtains/data/auroraDebugViews.constants';

const shader = readFileSync(
  resolve(__dirname, '../../../../../src/services/gpu/shaders/aurora/fragment.wesl'),
  'utf8',
);

describe('aurora debug view codes', () => {
  it('match between the TS list and the shader, in both directions', () => {
    const codes = [...shader.matchAll(/const\s+VIEW_(\w+)\s*:\s*u32\s*=\s*(\d+)u\s*;/g)].map(
      ([, name, code]) => [name!.toLowerCase().replace(/_/g, ' '), Number(code)],
    );
    expect(codes).toEqual(AURORA_DEBUG_VIEWS.map((view, index) => [view, index]));
  });
});
