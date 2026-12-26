import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { dustColumnTau } from '../../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../../tools/volumes/dust/readDustBricks';
import { eqToGal } from '../../../../tools/utils/math/eqToGal';
import { galToEq } from '../../../../tools/utils/math/galToEq';
import { volumeBrickArchivePath } from '../../../../src/utils/volume/volumeBrickArchivePath';
import {
  DUST_FIXTURE_ID,
  writeDustBrickFixture,
} from '../../../helpers/volumes/writeDustBrickFixture';

/** The checked-in fixture `tools/stars-rs` tests its dust column against
 *  (`dust.rs`). Bricks are written once; regenerate by deleting the folder, then `vitest -u`. */
const FIXTURE_DIR = join(__dirname, '../../../fixtures/dust-column');
if (!existsSync(join(FIXTURE_DIR, volumeBrickArchivePath(DUST_FIXTURE_ID, 'r8'))))
  writeDustBrickFixture(FIXTURE_DIR);

// Galactic pc: on axis, oblique inside the box, through the cloud's face, out the y and z faces.
const GAL_POINTS = [
  [60, 0, 0],
  [37.3, -11.9, 8.4],
  [11.3, 0.7, -0.4],
  [3000, 3000, 0],
  [500, -120, 260],
] as const;

it('pins the Rust column to the TS one', async () => {
  const dust = readDustBricks(FIXTURE_DIR, DUST_FIXTURE_ID);
  const points = GAL_POINTS.map((g) => {
    const eqPc = galToEq(g);
    return { eqPc, tau: dustColumnTau(dust, eqToGal(eqPc)) };
  });
  await expect(JSON.stringify({ points }, null, 2) + '\n').toMatchFileSnapshot(
    join(FIXTURE_DIR, 'expected.json'),
  );
});
