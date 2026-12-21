/**
 * Linked propagate must reach deposit and trace only through io.wesl's word views: a stray
 * GridElem import (grid::loadTrace, say) declares a second variable at slot 0 or 2, which
 * no linker or typecheck catches and which fails only at createShaderModule on a GPU.
 */
import { describe, expect, it } from 'vitest';

import propagateSource from '../../../../../src/services/gpu/shaders/mcpm/propagate.wesl?static';

describe('linked propagate.wesl', () => {
  it('binds deposit and trace only as atomic words', () => {
    expect(propagateSource.code).toMatch(
      /@binding\(0\)\s*var<storage,\s*read_write>\s*depositWords\s*:\s*array<atomic<u32>>/,
    );
    expect(propagateSource.code).toMatch(
      /@binding\(2\)\s*var<storage,\s*read_write>\s*traceWords\s*:\s*array<atomic<u32>>/,
    );
    expect(propagateSource.code).not.toContain('GridElem');
  });
});
