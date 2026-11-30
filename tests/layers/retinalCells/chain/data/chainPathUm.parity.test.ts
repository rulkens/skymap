/** The window's path is copied from the local-only bake's sidecar: a rebake that moves a landmark
 * inside the chain must move the copy, or the window opens beside the cells. Skipped in a checkout
 * without the bake, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { CHAIN_PATH_UM } from '../../../../../src/layers/retinalCells/chain/data/chainPathUm.constant';

const SIDECAR = join(process.cwd(), 'public/data/eye/cells/ganglion-chain.json');
// The sidecar's landmarks the path runs through after the axon's end, in order.
const LANDMARKS = [
  'ganglionNucleusCentre',
  'bipolarSomaTablePoint',
  'conePedicleTablePoint',
  'coneSomaModelledCentre',
  'coneOuterSegmentTipModelled',
];

it.skipIf(!existsSync(SIDECAR))(
  'runs through ganglion-chain.json’s landmarks (skipped: public/data/eye/cells/ is not in this checkout)',
  () => {
    const sidecar = JSON.parse(readFileSync(SIDECAR, 'utf-8')) as {
      landmarks: Record<string, { cellUm: number[] }>;
    };
    expect(CHAIN_PATH_UM.slice(1)).toEqual(
      LANDMARKS.map((name) => sidecar.landmarks[name]!.cellUm),
    );
  },
);
