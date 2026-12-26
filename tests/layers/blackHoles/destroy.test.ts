import { fake } from '../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { destroy } from '../../../src/layers/blackHoles/destroy';
import type { BlackHolesRuntime } from '../../../src/layers/blackHoles/@types/BlackHolesRuntime';

vi.mock('../../../src/services/gpu/destroyRenderer', () => ({ destroyRenderer: () => {} }));

describe('black holes destroy', () => {
  it('cancels the LUT slot, so an in-flight build commits nothing on a destroyed renderer', () => {
    const lutSlot = { cancel: vi.fn() };
    destroy(fake<BlackHolesRuntime>({ lutSlot }));
    expect(lutSlot.cancel).toHaveBeenCalledOnce();
  });
});
