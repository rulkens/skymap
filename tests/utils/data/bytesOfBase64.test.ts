import { describe, expect, it } from 'vitest';

import { bytesOfBase64 } from '../../../src/utils/data/bytesOfBase64';

describe('bytesOfBase64', () => {
  // A text decoder would turn every byte above 127 into two, and the baked grids are binary.
  it('keeps bytes above 127 as single bytes', () => {
    expect(bytesOfBase64(Buffer.from([0, 127, 128, 255]).toString('base64'))).toEqual(
      new Uint8Array([0, 127, 128, 255]),
    );
  });
});
