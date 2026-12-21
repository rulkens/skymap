import { describe, expect, it } from 'vitest';
import { moveDocToDeclaration } from '../../../../tools/utils/refactor/moveDocToDeclaration';

const move = (text: string, file = 'a.ts') => moveDocToDeclaration(text, file);

describe('moveDocToDeclaration', () => {
  it('moves the header onto an exported function, after the imports', () => {
    const r = move(`/**\n * Adds.\n */\nimport { x } from './x';\n\nexport function add() {}\n`);
    expect(r).toEqual({
      kind: 'moved',
      text: `import { x } from './x';\n\n/** Adds. */\nexport function add() {}\n`,
    });
  });

  it('moves onto a const, a type alias and a default-exported component', () => {
    const header = `/** Doc. */\nimport a from 'a';\n\n`;
    const cases: [string, string][] = [
      [`export const N = 1;\n`, `/** Doc. */\nexport const N = 1;\n`],
      [`export type T = number;\n`, `/** Doc. */\nexport type T = number;\n`],
      [
        `function Panel() {}\n\nexport default Panel;\n`,
        `/** Doc. */\nfunction Panel() {}\n\nexport default Panel;\n`,
      ],
    ];
    for (const [body, expected] of cases) {
      const r = move(header + body);
      expect(r.kind).toBe('moved');
      expect(r.kind === 'moved' && r.text).toBe(`import a from 'a';\n\n${expected}`);
    }
  });

  it('merges with an existing JSDoc, header text first', () => {
    const r = move(`/** Header. */\nimport a from 'a';\n\n/** Own. */\nexport const N = 1;\n`);
    expect(r).toEqual({
      kind: 'merged',
      text: `import a from 'a';\n\n/**\n * Header.\n *\n * Own.\n */\nexport const N = 1;\n`,
    });
  });

  it('treats two JSDocs on an import-free file as header plus own doc', () => {
    const r = move(`/** Header. */\n\n/** Own. */\nexport type T = 1;\n`);
    expect(r.kind).toBe('merged');
  });

  it('leaves a lone JSDoc already above the declaration alone', () => {
    expect(move(`/** Own. */\nexport type T = 1;\n`)).toEqual({ kind: 'unchanged' });
  });

  it('strips a leading "<symbol>: " or "<symbol> — " prefix', () => {
    for (const lead of ['addVec3: ', 'addVec3 — ']) {
      const r = move(
        `/** ${lead}Adds vectors. */\nimport a from 'a';\nexport function addVec3() {}\n`,
      );
      expect(r.kind === 'moved' && r.text).toContain('/** Adds vectors. */');
    }
  });

  it('keeps multi-line text and bullets', () => {
    const r = move(`/**\n * One.\n *\n *   - two\n */\nimport a from 'a';\nexport type T = 1;\n`);
    expect(r.kind === 'moved' && r.text).toContain(
      '/**\n * One.\n *\n *   - two\n */\nexport type T',
    );
  });

  describe('skips', () => {
    it('several exports', () => {
      expect(
        move(`/** H. */\nimport a from 'a';\nexport const A = 1;\nexport const B = 2;\n`),
      ).toEqual({
        kind: 'skipped',
        reason: 'several-exports',
      });
    });
    it('no export', () => {
      expect(move(`/** H. */\nimport a from 'a';\nconst A = 1;\n`)).toEqual({
        kind: 'skipped',
        reason: 'no-export',
      });
    });
    it('a // header before the doc', () => {
      expect(move(`// note\n/** H. */\nimport a from 'a';\nexport const A = 1;\n`)).toEqual({
        kind: 'skipped',
        reason: 'non-jsdoc-header',
      });
    });
    it('a license header', () => {
      expect(move(`/** @license MIT */\nimport a from 'a';\nexport const A = 1;\n`)).toEqual({
        kind: 'skipped',
        reason: 'license',
      });
    });
    it('a plain // header is not a header at all', () => {
      expect(move(`// H\nimport a from 'a';\nexport const A = 1;\n`)).toEqual({
        kind: 'unchanged',
      });
    });
  });
});
