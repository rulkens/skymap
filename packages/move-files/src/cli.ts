/**
 * move-files: move files and rewrite every reference to them in one pass.
 *
 *   move-files <from> <to> | --manifest <file.json> [--dry]
 *
 * A folder `from` moves every file git lists under it.
 * Exit 0 clean, 1 written (or `--dry`) with findings, 2 refused or bad
 * arguments with nothing written, 3 a write failed partway.
 */

import { runMoveFiles } from './runMoveFiles';

process.exitCode = runMoveFiles(process.argv.slice(2), process.cwd(), {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
});
