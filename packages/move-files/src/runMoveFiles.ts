import { posix } from 'node:path';
import { parseArgs } from 'node:util';
import type { MovePair } from './@types/MovePair';
import { applyPlan } from './applyPlan';
import { listProjectFiles } from './listProjectFiles';
import { loadMoveContext } from './loadMoveContext';
import { planMoves } from './planMoves';
import { readMoveManifest } from './readMoveManifest';
import { readSnapshot } from './readSnapshot';
import { renderMoveReport } from './renderMoveReport';

const USAGE =
  'Usage: move-files <from> <to>  |  move-files --manifest <file.json>  [--dry]\n' +
  '  A folder <from> moves every file git lists under it.';

function requestedMoves(argv: readonly string[], root: string) {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: { manifest: { type: 'string' }, dry: { type: 'boolean', default: false } },
  });
  const dry = values.dry ?? false;
  if (values.manifest !== undefined && positionals.length === 0)
    return { moves: readMoveManifest(values.manifest, root), dry };
  if (values.manifest === undefined && positionals.length === 2)
    return { moves: [{ from: positionals[0]!, to: positionals[1]! } satisfies MovePair], dry };
  throw new Error(USAGE);
}

/** The CLI body with its argv, working directory and output injected, so tests call it in-process. Returns the exit code. */
export function runMoveFiles(
  argv: readonly string[],
  root: string,
  out: { stdout: (text: string) => void; stderr: (text: string) => void },
): number {
  const err = (line: string) => out.stderr(`move-files: ${line}\n`);
  let result;
  let dry: boolean;
  try {
    const request = requestedMoves(argv, root);
    dry = request.dry;
    const paths = listProjectFiles(root);
    result = planMoves(request.moves, readSnapshot(paths), loadMoveContext(root, paths));
  } catch (error) {
    err(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (!result.ok) {
    for (const r of result.refusals) err(`${r.code}: ${r.path} ${r.detail}`);
    return 2;
  }

  const { plan } = result;
  out.stdout(renderMoveReport(plan, root));
  if (dry) {
    out.stdout('\nmove-files: --dry, nothing saved.\n');
  } else {
    const { failed, completed } = applyPlan(plan, root);
    if (failed !== null) {
      err(`writing ${posix.relative(root, failed)} failed.`);
      err(`${completed.length} file(s) were finished:`);
      for (const path of completed) err(`  ${posix.relative(root, path)}`);
      err('A moved file not finished sits beside its destination as <name>.move-files-tmp.');
      return 3;
    }
    out.stdout('\nmove-files: saved.\n');
  }
  return plan.findings.length > 0 ? 1 : 0;
}
