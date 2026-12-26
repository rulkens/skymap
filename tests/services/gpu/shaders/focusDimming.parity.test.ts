/**
 * Parity guard: the focus dimming constants are authored in `lib/focusUniforms.wesl`
 * and mirrored in TS for the CPU-dimmed curated stars. `?static` linking injects no
 * values, so a test keeps the two in step.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { FOCUS_CORE_FRACTION } from '../../../../src/data/focusCoreFraction';
import { FOCUS_DIM_FLOOR } from '../../../../src/data/focusDimFloor';
import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/focusUniforms.wesl'),
  'utf-8',
);

describe('focusUniforms.wesl ↔ focus dimming TS constants parity', () => {
  it('the core fraction matches', () => {
    expect(weslF32Constant(SOURCE, 'FOCUS_CORE_FRACTION')).toBe(FOCUS_CORE_FRACTION);
  });

  it('the dim floor matches', () => {
    expect(weslF32Constant(SOURCE, 'FOCUS_DIM_FLOOR')).toBe(FOCUS_DIM_FLOOR);
  });
});
