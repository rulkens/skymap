/**
 * The Rust file-shape rules R1-R5 (`.claude/rules/rust-file-shape.md`) over `tools/*-rs/src`.
 * Ratchet idiom of componentFolder.test.ts: a debt entry must still exist and still break its
 * rule, or the test fails asking for its removal.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  R1_CODE_LINES_ALLOWED,
  R2_INLINE_TESTS_ALLOWED,
  R3_COMMENT_BUDGET_ALLOWED,
  R4_FOLDER_FILES_ALLOWED,
  R5_MAIN_WIRING_ALLOWED,
} from '../helpers/conventions/rustFileShapeDebt';

const MAX_CODE_LINES = 250;
const MAX_INLINE_TEST_LINES = 150;
const MAX_HEADER_LINES = 10;
const MAX_FOLDER_FILES = 8;

const crates = readdirSync('tools', { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name.endsWith('-rs'))
  .map((e) => join('tools', e.name, 'src'));

function rustFilesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return rustFilesUnder(path);
    return e.name.endsWith('.rs') ? [path] : [];
  });
}

const files = crates.flatMap(rustFilesUnder);
expect(files.length).toBeGreaterThan(0);

const isComment = (line: string) => line.trim().startsWith('//');
const isBlank = (line: string) => line.trim() === '';

type Shape = {
  codeLines: number;
  commentLines: number;
  headerLines: number;
  inlineTestLines: number;
  topLevelItems: string[];
};

const TOP_LEVEL_ITEM =
  /^(?:pub(?:\([a-z]+\))?\s+)?(?:async\s+)?(fn\s+\w+|struct|enum|impl|trait|const|static)\b/;

function shapeOf(file: string): Shape {
  const lines = readFileSync(file, 'utf8').split('\n');
  const cut = lines.findIndex((l) => l.trim().startsWith('#[cfg(test)]'));
  const prod = cut === -1 ? lines : lines.slice(0, cut);
  const test = cut === -1 ? [] : lines.slice(cut);
  // `#[cfg(test)] mod tests;` points at tests.rs: no inline body to count.
  const isDeclaration = /^\s*(?:pub\s+)?mod\s+\w+;\s*$/.test(
    test.find((l, i) => i > 0 && !isBlank(l)) ?? '',
  );
  const headerEnd = lines.findIndex((l) => !isComment(l));
  return {
    codeLines: prod.filter((l) => !isBlank(l) && !isComment(l)).length,
    commentLines: prod.filter(isComment).length,
    headerLines: headerEnd === -1 ? lines.length : headerEnd,
    inlineTestLines: isDeclaration ? 0 : test.filter((l) => !isBlank(l)).length,
    topLevelItems: prod.flatMap((l) => {
      const item = TOP_LEVEL_ITEM.exec(l)?.[1];
      return item ? [item] : [];
    }),
  };
}

const shapes = new Map(files.map((f) => [f, shapeOf(f)]));
const shape = (f: string) => shapes.get(f)!;

const folderCounts = new Map<string, number>();
for (const f of files) {
  if (f.endsWith('/tests.rs')) continue;
  const dir = f.slice(0, f.lastIndexOf('/'));
  folderCounts.set(dir, (folderCounts.get(dir) ?? 0) + 1);
}

type Rule = {
  name: string;
  allowed: Set<string>;
  subjects: string[];
  breaks: (subject: string) => boolean;
};

const rules: Rule[] = [
  {
    name: `R1: more than ${MAX_CODE_LINES} code lines`,
    allowed: R1_CODE_LINES_ALLOWED,
    subjects: files,
    breaks: (f) => shape(f).codeLines > MAX_CODE_LINES,
  },
  {
    name: `R2: inline test module over ${MAX_INLINE_TEST_LINES} lines`,
    allowed: R2_INLINE_TESTS_ALLOWED,
    subjects: files,
    breaks: (f) => shape(f).inlineTestLines > MAX_INLINE_TEST_LINES,
  },
  {
    name: `R3: header over ${MAX_HEADER_LINES} lines or comments over half the code`,
    allowed: R3_COMMENT_BUDGET_ALLOWED,
    subjects: files,
    breaks: (f) => {
      const s = shape(f);
      return s.headerLines > MAX_HEADER_LINES || s.commentLines * 2 > s.codeLines;
    },
  },
  {
    name: `R4: more than ${MAX_FOLDER_FILES} .rs files in a folder`,
    allowed: R4_FOLDER_FILES_ALLOWED,
    subjects: [...folderCounts.keys()],
    breaks: (dir) => folderCounts.get(dir)! > MAX_FOLDER_FILES,
  },
  {
    name: 'R5: main.rs holds more than mod, use and fn main',
    allowed: R5_MAIN_WIRING_ALLOWED,
    subjects: files.filter((f) => f.endsWith('/main.rs')),
    breaks: (f) => shape(f).topLevelItems.some((item) => item !== 'fn main'),
  },
];

describe.each(rules)('Rust file shape, $name', ({ allowed, subjects, breaks }) => {
  it('no file outside the debt list breaks it', () => {
    expect(subjects.filter((s) => !allowed.has(s) && breaks(s))).toEqual([]);
  });

  it('every debt entry still exists and still breaks it', () => {
    const stale = [...allowed].filter((s) => !subjects.includes(s) || !breaks(s));
    expect(stale).toEqual([]);
  });
});
