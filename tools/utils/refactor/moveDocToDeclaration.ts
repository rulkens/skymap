import ts from 'typescript';
import type { DocMoveResult } from '../../@types/refactor/DocMoveResult';

const LICENSE = /@license|copyright|\bSPDX\b/i;

function docBody(comment: string): string[] {
  return comment
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\*? ?/, '').trimEnd())
    .filter((line, i, all) => !((i === 0 || i === all.length - 1) && line === ''));
}

function renderDoc(lines: readonly string[]): string {
  if (lines.length === 1 && !lines[0]!.includes('*/')) return `/** ${lines[0]} */`;
  return `/**\n${lines.map((line) => (line === '' ? ' *' : ` * ${line}`)).join('\n')}\n */`;
}

function stripSymbolPrefix(lines: string[], name: string): string[] {
  const [first = '', ...rest] = lines;
  const prefix = new RegExp(`^${name}\\s*(?::|—|–)\\s+`);
  return [first.replace(prefix, ''), ...rest];
}

// Exported names with the statement that declares each; `export default Name` points at the
// local declaration of Name. A name declared by several statements (overloads) counts once.
function exportedStatements(sf: ts.SourceFile): Map<string, ts.Statement> {
  const found = new Map<string, ts.Statement>();
  const exportedModifier = (s: ts.Statement): boolean =>
    ts.canHaveModifiers(s) &&
    (ts.getModifiers(s) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const localByName = new Map<string, ts.Statement>();
  for (const s of sf.statements) {
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) localByName.set(d.name.text, s);
        if (exportedModifier(s)) found.set(d.name.getText(sf), s);
      }
    } else if (
      (ts.isFunctionDeclaration(s) ||
        ts.isClassDeclaration(s) ||
        ts.isTypeAliasDeclaration(s) ||
        ts.isInterfaceDeclaration(s) ||
        ts.isEnumDeclaration(s)) &&
      s.name
    ) {
      if (!localByName.has(s.name.text)) localByName.set(s.name.text, s);
      const isDefault = (ts.getModifiers(s) ?? []).some(
        (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
      );
      if (exportedModifier(s) && !found.has(isDefault ? 'default' : s.name.text)) {
        found.set(isDefault ? 'default' : s.name.text, s);
      }
    } else if (ts.isExportDeclaration(s) || ts.isModuleDeclaration(s)) {
      found.set(`#${s.pos}`, s);
    } else if (ts.isExportAssignment(s)) {
      const target = ts.isIdentifier(s.expression) ? localByName.get(s.expression.text) : undefined;
      found.set('default', target ?? s);
    }
  }
  return found;
}

/**
 * Moves a leading JSDoc block that sits above the imports onto the file's one exported
 * declaration (the owner rule: a symbol's doc sits directly above it). Pure text in, text out.
 */
export function moveDocToDeclaration(text: string, fileName: string): DocMoveResult {
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  const first = sf.statements[0];
  if (!first) return { kind: 'unchanged' };
  const leading = ts.getLeadingCommentRanges(text, 0) ?? [];
  const isDoc = (r: ts.CommentRange): boolean => text.startsWith('/**', r.pos);
  const exported = exportedStatements(sf);
  const target = exported.size === 1 ? [...exported.values()][0]! : undefined;
  // A lone JSDoc above the declaration itself is its own doc, not a header.
  const docs = leading.filter(isDoc);
  const header = first === target && docs.length < 2 ? undefined : docs[0];
  if (!header) return { kind: 'unchanged' };
  if (leading[0] !== header) return { kind: 'skipped', reason: 'non-jsdoc-header' };
  const raw = text.slice(header.pos, header.end);
  if (LICENSE.test(raw)) return { kind: 'skipped', reason: 'license' };
  if (exported.size === 0) return { kind: 'skipped', reason: 'no-export' };
  if (!target) return { kind: 'skipped', reason: 'several-exports' };

  const name = [...exported.keys()][0]!;
  const symbol = name === 'default' || name.startsWith('#') ? declaredName(target) : name;
  const moved = symbol ? stripSymbolPrefix(docBody(raw), symbol) : docBody(raw);
  const own = (ts.getLeadingCommentRanges(text, target.pos) ?? []).filter(isDoc).pop();
  const ownIsAttached = own !== undefined && own !== header && own.end <= target.getStart(sf);

  const declStart = target.getStart(sf);
  let afterHeader = header.end;
  while (/\s/.test(text[afterHeader] ?? 'x')) afterHeader++;
  let out: string;
  if (ownIsAttached) {
    const merged = renderDoc([...moved, '', ...docBody(text.slice(own.pos, own.end))]);
    out = text.slice(afterHeader, own.pos) + merged + text.slice(own.end);
  } else {
    out = text.slice(afterHeader, declStart) + `${renderDoc(moved)}\n` + text.slice(declStart);
  }
  return { kind: ownIsAttached ? 'merged' : 'moved', text: out };
}

function declaredName(s: ts.Statement): string | undefined {
  if (ts.isVariableStatement(s)) {
    const d = s.declarationList.declarations[0];
    return d && ts.isIdentifier(d.name) ? d.name.text : undefined;
  }
  return 'name' in s && s.name && ts.isIdentifier(s.name as ts.Node)
    ? (s.name as ts.Identifier).text
    : undefined;
}
