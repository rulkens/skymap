/** The chain's place is copied from the local-only bake's sidecar into code (the camera's ganglion
 * site needs it before anything loads): a rebake that moves the chain must move the copy. Skipped
 * in a checkout without the bake, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';

const SIDECAR = join(process.cwd(), 'public/data/eye/cells/ganglion-chain.json');

it.skipIf(!existsSync(SIDECAR))('matches ganglion-chain.json’s eyeFromCell', () => {
  const sidecar = JSON.parse(readFileSync(SIDECAR, 'utf-8')) as {
    eyeFromCell: { matrixRowMajor: number[][] };
  };
  expect(sidecar.eyeFromCell.matrixRowMajor.slice(0, 3)).toEqual(EYE_FROM_CELL);
});
