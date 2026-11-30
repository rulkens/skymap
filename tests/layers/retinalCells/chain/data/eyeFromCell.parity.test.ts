/** The chain's place is copied from the local-only bake's sidecar into code (the camera's ganglion
 * site needs it before anything loads): a rebake that moves the chain must move the copy. Skipped
 * in a checkout without the bake, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';

const SIDECAR = join(process.cwd(), 'public/data/eye/cells/ganglion-chain.json');

// The only check that runs in CI: the committed numbers are the bake's rigid fit (a rotation, 1/1000 µm→mm).
it('is a rotation scaled from µm to mm', () => {
  const rows = EYE_FROM_CELL.map((row) => row.slice(0, 3));
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const dot = rows[i]!.reduce((sum, value, k) => sum + value * rows[j]![k]!, 0);
      expect(dot * 1e6).toBeCloseTo(i === j ? 1 : 0, 3);
    }
  }
});

it.skipIf(!existsSync(SIDECAR))(
  'matches ganglion-chain.json’s eyeFromCell (skipped: public/data/eye/cells/ is not in this checkout)',
  () => {
    const sidecar = JSON.parse(readFileSync(SIDECAR, 'utf-8')) as {
      eyeFromCell: { matrixRowMajor: number[][] };
    };
    expect(sidecar.eyeFromCell.matrixRowMajor.slice(0, 3)).toEqual(EYE_FROM_CELL);
  },
);
