/**
 * The `doc-to-declaration` subcommand: file arguments or `--from-git-diff <range>` in, files
 * rewritten (prettier-formatted) unless `--dry`, a moved / merged / skipped summary out.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as prettier from 'prettier';
import { argValue } from '../cli/argValue';
import { moveDocToDeclaration } from './moveDocToDeclaration';

export const DOC_TO_DECLARATION_USAGE =
  'refactor doc-to-declaration <file>... | --from-git-diff <range> [--dry]';

export async function runDocToDeclaration(argv: readonly string[]): Promise<void> {
  const range = argValue(argv, '--from-git-diff');
  const args = argv
    .slice(1)
    .filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--from-git-diff');
  const fromGit =
    range === undefined
      ? []
      : execFileSync('git', ['diff', '--name-only', '--diff-filter=d', range], { encoding: 'utf8' })
          .split('\n')
          .filter(Boolean);
  const files = [...new Set([...args, ...fromGit])].filter(
    (f) => /\.tsx?$/.test(f) && existsSync(f),
  );
  const dry = argv.includes('--dry');
  const moved: string[] = [];
  const merged: string[] = [];
  const skipped = new Map<string, string[]>();
  for (const file of files) {
    const result = moveDocToDeclaration(readFileSync(file, 'utf8'), file);
    if (result.kind === 'skipped') {
      skipped.set(result.reason, [...(skipped.get(result.reason) ?? []), file]);
    }
    if (result.kind !== 'moved' && result.kind !== 'merged') continue;
    (result.kind === 'moved' ? moved : merged).push(file);
    if (dry) continue;
    const config = (await prettier.resolveConfig(file)) ?? {};
    writeFileSync(file, await prettier.format(result.text, { ...config, filepath: file }));
  }
  const skippedCount = [...skipped.values()].reduce((n, list) => n + list.length, 0);
  const lines = [
    `${dry ? 'Would move' : 'Moved'} ${moved.length}, merged ${merged.length}, skipped ${skippedCount} of ${files.length} files.`,
    ...merged.map((f) => `  merged with an existing JSDoc: ${f}`),
    ...[...skipped].map(([reason, list]) => `  skipped (${reason}): ${list.length}`),
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}
