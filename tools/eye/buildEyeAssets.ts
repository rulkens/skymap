/**
 * buildEyeAssets — turn the eye's hand-made raw inputs into `public/data/eye/`,
 * the one place the app's eye Layer and the eye bench read them from (via `dataUrl`).
 *
 *   eye/whole-eye.glb          the GLB, copied: the renderer parses glTF itself
 *   eye/iris-polar-relief.png  lossless re-encode, alpha (relief) verified bit-exact
 *   eye/sclera-disc.png        same
 *   eye/nerve-sheath.png, .json  same, and its chart copied
 *   eye/retina-*.png, .json    the retina material maps halved, plus their decode (bakeRetinaAssets)
 *   eye/tissue-map.png         lossless re-encode, all four channels data, verified bit-exact
 *   eye/muscle-detail.png      same
 *   eye/fovea-detail.png       same
 *   eye/retina-oct*            the OCT's layer depths, flattened volume mips and sidecar (bakeRetinaOct)
 *   eye/env/environments.json  the bake's index, plus per-environment cube/meta/preview
 *
 * Re-runnable: it only adds or replaces files under `eye/`. Run `build-data-manifest`
 * after (the npm script does) to hash them.
 */
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { encodeRgbaPngLossless } from '../utils/eye/encodeRgbaPngLossless';
import { bakeRetinaAssets } from './bakeRetinaAssets';
import { bakeRetinaOct } from './bakeRetinaOct';
import { readEyeEnvironmentIndex } from '../utils/eye/readEyeEnvironmentIndex';
import { rawDataPath } from '../utils/io/rawDataRegistry';

function write(outDir: string, name: string, bytes: Buffer): void {
  const to = join(outDir, name);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, bytes);
  process.stderr.write(`buildEyeAssets: wrote eye/${name} (${bytes.length} bytes)\n`);
}

function copy(outDir: string, name: string, from: string): void {
  const to = join(outDir, name);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  process.stderr.write(`buildEyeAssets: copied eye/${name}\n`);
}

export async function buildEyeAssets(dataDir: string): Promise<void> {
  const outDir = join(dataDir, 'eye');
  if (existsSync(dataDir) && lstatSync(dataDir).isSymbolicLink()) {
    process.stderr.write(
      `buildEyeAssets: ${dataDir} is a symlink to ${realpathSync(dataDir)}; writing eye/ there. ` +
        'The manifest pass skips a symlink, so these files stay unhashed (dataUrl passes them through) ' +
        'until that checkout runs build-data-manifest.\n',
    );
  }

  copy(outDir, 'whole-eye.glb', rawDataPath('eye.model'));
  write(
    outDir,
    'iris-polar-relief.png',
    await encodeRgbaPngLossless(rawDataPath('eye.irisRelief')),
  );
  write(outDir, 'sclera-disc.png', await encodeRgbaPngLossless(rawDataPath('eye.scleraDisc')));
  write(outDir, 'nerve-sheath.png', await encodeRgbaPngLossless(rawDataPath('eye.nerveSheath')));
  copy(outDir, 'nerve-sheath.json', rawDataPath('eye.nerveSheathChart'));
  for (const [name, bytes] of Object.entries(await bakeRetinaAssets())) write(outDir, name, bytes);
  write(outDir, 'tissue-map.png', await encodeRgbaPngLossless(rawDataPath('eye.tissueMap')));
  write(outDir, 'muscle-detail.png', await encodeRgbaPngLossless(rawDataPath('eye.muscleDetail')));
  write(outDir, 'fovea-detail.png', await encodeRgbaPngLossless(rawDataPath('eye.foveaDetail')));
  const oct = await bakeRetinaOct();
  if (oct) for (const [name, bytes] of Object.entries(oct)) write(outDir, name, bytes);
  else
    process.stderr.write(
      'buildEyeAssets: no OCT in data/raw/eye/octa500/derived, skipping retina-oct ' +
        '(run packages/eye-bench/scripts/buildRetinaOct.py).\n',
    );

  const envDir = rawDataPath('eye.env');
  const environments = readEyeEnvironmentIndex(envDir);
  if (!environments) {
    process.stderr.write(
      'buildEyeAssets: no environments.json in data/raw/eye/env, skipping environments ' +
        '(run packages/eye-bench/scripts/bakeEnvironments.py).\n',
    );
    return;
  }
  for (const { files } of environments) {
    for (const file of [files.cube, files.meta, files.preview]) {
      if (!existsSync(join(envDir, file)))
        throw new Error(`environments.json names missing ${file}`);
      copy(outDir, `env/${file}`, join(envDir, file));
    }
  }
  copy(outDir, 'env/environments.json', join(envDir, 'environments.json'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildEyeAssets(resolve('public/data'));
}
