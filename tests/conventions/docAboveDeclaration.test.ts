/**
 * A symbol's doc comment sits directly above its declaration, not as a file header above the
 * imports: a one-export file with a `/**` block before its first statement is a violation.
 * Detection is the refactor tool's own (`moveDocToDeclaration`), so `npm run refactor --
 * doc-to-declaration <file>` fixes exactly what this flags. The debt ledger is a ratchet: an
 * entry must still violate, or be removed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { moveDocToDeclaration } from '../../tools/utils/refactor/moveDocToDeclaration';
import { DOC_ABOVE_DECLARATION_DEBT } from '../helpers/conventions/docAboveDeclarationDebt';
import { walkFiles } from '../helpers/conventions/walkFiles';

const ROOTS = [
  'src',
  'tools',
  ...readdirSync('packages').map((pkg) => `packages/${pkg}/src`),
].filter((dir) => {
  try {
    readdirSync(dir);
    return true;
  } catch {
    return false;
  }
});
const files = ROOTS.flatMap((dir) => walkFiles(dir, ['.ts', '.tsx']));
expect(files.length).toBeGreaterThan(0);

function violates(file: string): boolean {
  const { kind } = moveDocToDeclaration(readFileSync(file, 'utf8'), file);
  return kind === 'moved' || kind === 'merged';
}

describe('doc above declaration', () => {
  it('no one-export file keeps its doc as a header above the imports', () => {
    const offenders = files.filter((f) => !DOC_ABOVE_DECLARATION_DEBT.has(f) && violates(f));
    expect(offenders).toEqual([]);
  });

  it('every DOC_ABOVE_DECLARATION_DEBT entry still exists and still violates', () => {
    const stale = [...DOC_ABOVE_DECLARATION_DEBT].filter((f) => !files.includes(f) || !violates(f));
    expect(stale).toEqual([]);
  });
});
