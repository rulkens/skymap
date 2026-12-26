import { describe, expect, it } from 'vitest';
import type { Press } from '../../../src/@types/input/Press';
import { CONTROL_BINDINGS } from '../../../src/data/input/controlBindings';
import { bindPress } from '../../../src/utils/input/bindPress';

const press = (p: Partial<Press>): Press => ({
  button: 0,
  pointerType: 'mouse',
  shift: false,
  ctrl: false,
  alt: false,
  meta: false,
  ...p,
});
const cosmomap = CONTROL_BINDINGS.cosmomap;

describe('bindPress', () => {
  it('right and middle mouse bind to pan', () => {
    expect(bindPress(cosmomap, press({ button: 2 }))).toBe('pan');
    expect(bindPress(cosmomap, press({ button: 1 }))).toBe('pan');
  });

  it('left mouse, touch and pen bind to orbit', () => {
    expect(bindPress(cosmomap, press({}))).toBe('orbit');
    expect(bindPress(cosmomap, press({ pointerType: 'touch' }))).toBe('orbit');
    expect(bindPress(cosmomap, press({ pointerType: 'pen' }))).toBe('orbit');
  });
});
