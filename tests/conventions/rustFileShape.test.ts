/**
 * The Rust file-shape rules R1-R5 (`.claude/rules/rust-file-shape.md`) over `tools/*-rs/src`.
 * Ratchet idiom of componentFolder.test.ts: a debt entry must still exist and still break its
 * rule, or the test fails asking for its removal.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { walkFiles } from '../helpers/conventions/walkFiles';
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

const crateSrcDirs = readdirSync('tools', { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name.endsWith('-rs'))
  .map((e) => join('tools', e.name, 'src'));

const files = crateSrcDirs.flatMap((dir) => walkFiles(dir, ['.rs']));
expect(files.length).toBeGreaterThan(0);

const isComment = (line: string) => line.trim().startsWith('//');
const isBlank = (line: string) => line.trim() === '';
const nonBlank = (lines: string[]) => lines.filter((l) => !isBlank(l));

type Shape = {
  codeLines: number;
  commentLines: number;
  headerLines: number;
  inlineTestLines: number;
  /** Non-blank lines follow the test module, so it is not last in its file. */
  testsNotLast: boolean;
};

/** A `tests.rs` is test code throughout: R1 and R3 do not apply and it has no size cap. */
const isTestsFile = (file: string) => file.endsWith('/tests.rs');

/** The production part ends at the `#[cfg(test)]` attribute of a `mod`; everything after it is the test module. */
export function shapeOf(source: string): Shape {
  const lines = source.split('\n');
  const cut = lines.findIndex(
    (l, i) =>
      l.trim() === '#[cfg(test)]' &&
      /^\s*(?:pub\s+)?mod\s+\w+/.test(lines.slice(i + 1).find((n) => !isBlank(n)) ?? ''),
  );
  const prod = cut === -1 ? lines : lines.slice(0, cut);
  const test = cut === -1 ? [] : lines.slice(cut);
  // Where the test module ends: its declaration line (`mod tests;`), or the column-0 `}` of an inline body.
  const moduleStart = test.findIndex((l) => /^\s*(?:pub\s+)?mod\s+\w+/.test(l));
  const isDeclaration = moduleStart !== -1 && /;\s*$/.test(test[moduleStart] ?? '');
  const moduleEnd = isDeclaration
    ? moduleStart
    : test.findIndex((l, i) => i > moduleStart && l.startsWith('}'));
  const after = moduleEnd === -1 ? [] : test.slice(moduleEnd + 1);
  const headerEnd = lines.findIndex((l) => !isComment(l));
  return {
    codeLines: prod.filter((l) => !isBlank(l) && !isComment(l)).length,
    commentLines: prod.filter(isComment).length,
    headerLines: headerEnd === -1 ? lines.length : headerEnd,
    inlineTestLines: isDeclaration ? 0 : nonBlank(test).length,
    testsNotLast: nonBlank(after).length > 0,
  };
}

/** `main.rs` may hold only these at column 0 (indented lines belong to the item above them). */
const MAIN_WIRING_LINE =
  /^(?:\s|\/\/|(?:pub(?:\([a-z]+\))?\s+)?(?:mod|use)\s|fn main\b|#!?\[|[})\]])/;

/** The first column-0 line of `main.rs` that is not CLI wiring. */
export function firstNonWiringLine(source: string): string | undefined {
  return source.split('\n').find((l) => l !== '' && !MAIN_WIRING_LINE.test(l));
}

const sources = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
const shapes = new Map(files.map((f) => [f, shapeOf(sources.get(f)!)]));
const shape = (f: string) => shapes.get(f)!;

const folderCounts = new Map<string, number>();
for (const f of files) {
  if (isTestsFile(f)) continue;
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
    breaks: (f) => !isTestsFile(f) && shape(f).codeLines > MAX_CODE_LINES,
  },
  {
    name: `R2: inline test module over ${MAX_INLINE_TEST_LINES} lines, or not last in its file`,
    allowed: R2_INLINE_TESTS_ALLOWED,
    subjects: files,
    breaks: (f) => shape(f).inlineTestLines > MAX_INLINE_TEST_LINES || shape(f).testsNotLast,
  },
  {
    name: `R3: header over ${MAX_HEADER_LINES} lines or comments over half the code`,
    allowed: R3_COMMENT_BUDGET_ALLOWED,
    subjects: files,
    breaks: (f) => {
      const s = shape(f);
      return (
        !isTestsFile(f) && (s.headerLines > MAX_HEADER_LINES || s.commentLines * 2 > s.codeLines)
      );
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
    breaks: (f) => firstNonWiringLine(sources.get(f)!) !== undefined,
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

describe('Rust file-shape counting', () => {
  const body = 'fn a() {}\n'.repeat(5);

  it('flags a test module that is not last, and counts only the prod part before it', () => {
    const s = shapeOf(`${body}#[cfg(test)]\nmod tests;\n${body}`);
    expect(s.testsNotLast).toBe(true);
    expect(s.codeLines).toBe(5);
    expect(shapeOf(`${body}#[cfg(test)]\nmod tests;\n`).testsNotLast).toBe(false);
  });

  it('flags code after an inline test module, and accepts one that runs to EOF', () => {
    expect(
      shapeOf(`${body}#[cfg(test)]\nmod tests {\n    fn t() {}\n}\n${body}`).testsNotLast,
    ).toBe(true);
    const last = shapeOf(`${body}#[cfg(test)]\nmod tests {\n    fn t() {}\n}\n`);
    expect(last.testsNotLast).toBe(false);
    expect(last.inlineTestLines).toBe(4);
  });

  it('treats a tests.rs as test code', () => {
    expect(isTestsFile('tools/x-rs/src/a/tests.rs')).toBe(true);
    expect(isTestsFile('tools/x-rs/src/a.rs')).toBe(false);
  });

  it('accepts wiring in main.rs and names the first line that is not', () => {
    const wiring =
      '//! cli\nmod a;\nuse b::{\n    c,\n};\n#[allow(x)]\nfn main() {\n    run();\n}\n';
    expect(firstNonWiringLine(wiring)).toBeUndefined();
    expect(firstNonWiringLine(`${wiring}const X: u32 = 1;\n`)).toBe('const X: u32 = 1;');
    expect(firstNonWiringLine(`${wiring}fn helper() {}\n`)).toBe('fn helper() {}');
  });
});
