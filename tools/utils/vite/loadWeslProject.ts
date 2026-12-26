import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'smol-toml';
import { glob } from 'tinyglobby';
import { unixPath } from './unixPath.ts';
import type { WeslProject } from '../../@types/vite/WeslProject';

/** Reads a wesl.toml and every shader it includes, once. */
export async function loadWeslProject(tomlFile: string): Promise<WeslProject> {
  const tomlDir = path.dirname(tomlFile);
  const toml = parse(await readFile(tomlFile, 'utf8')) as { include: string[]; root: string };
  const root = path.resolve(tomlDir, toml.root);
  const files = await glob(toml.include, { cwd: tomlDir, absolute: true });
  const sources = await Promise.all(files.map((file) => readFile(file, 'utf8')));
  const weslSrc = Object.fromEntries(
    files.map((file, i) => [
      unixPath(path.relative(root, file)),
      sources[i]!.replace(/\r\n/g, '\n'),
    ]),
  );
  return { root, debugWeslRoot: unixPath(path.relative(tomlDir, root)), files, weslSrc };
}
