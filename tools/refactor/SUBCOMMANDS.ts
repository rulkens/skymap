import { planDelete } from '../utils/refactor/planDelete';
import { planParamsToObject } from '../utils/refactor/planParamsToObject';
import { planRemoveProp } from '../utils/refactor/planRemoveProp';
import { planRename } from '../utils/refactor/planRename';
import { planRenameProp } from '../utils/refactor/planRenameProp';
import { renameMergeRefusal } from '../utils/refactor/renameMergeRefusal';
import { renderRefReport } from '../utils/refactor/renderRefReport';
import { resolveSymbol } from '../utils/refactor/resolveSymbol';
import type { Subcommand } from './@types/Subcommand';

// A `legacy` row mutates the ts-morph project after the driver printed its preview; a
// `plan` row only describes what to change. `arity` is how many positionals the row needs.
export const SUBCOMMANDS: readonly Subcommand[] = [
  {
    accepts: 'symbol',
    kind: 'plan',
    name: 'rename',
    arity: 2,
    checks: false,
    usage: 'refactor rename  <file>#<symbol> <newName>   [--no-file-rename]',
    plan: ({ engine, address, found, read, exists, positionals, flags }) =>
      planRename({
        address,
        found,
        newName: positionals[1] ?? '',
        renameFile: !flags['--no-file-rename'],
        root: engine.root,
        read,
        exists,
      }),
  },
  {
    accepts: 'symbol',
    kind: 'legacy',
    name: 'extract',
    arity: 2,
    checks: false,
    usage: 'refactor extract <file>#<symbol> <dest.ts>',
    run: async ({ project, address, positionals }) => {
      const { planExtract } = await import('../utils/refactor/planExtract');
      planExtract(project, resolveSymbol(project, address), positionals[1] ?? '');
    },
  },
  {
    accepts: 'symbol',
    kind: 'legacy',
    name: 'inline',
    arity: 1,
    checks: false,
    usage: 'refactor inline  <file>#<symbol>',
    run: async ({ project, address, report }) => {
      const { planInline } = await import('../utils/refactor/planInline');
      planInline(project, resolveSymbol(project, address), report);
    },
  },
  {
    accepts: 'symbol',
    kind: 'plan',
    name: 'delete',
    arity: 1,
    checks: false,
    usage: 'refactor delete  <file>#<symbol>',
    plan: ({ engine, address, found, read, exists }) =>
      planDelete({ found, root: engine.root, read, exists }),
  },
  {
    accepts: 'symbol',
    kind: 'report',
    name: 'refs',
    arity: 1,
    checks: false,
    usage: 'refactor refs    <file>#<symbol>',
    report: ({ found, flags }) => renderRefReport(found.report, flags['--json']),
  },
  {
    accepts: 'prop',
    kind: 'report',
    name: 'prop-refs',
    arity: 1,
    checks: false,
    usage: 'refactor prop-refs <file>#<Type>.<prop>',
    report: ({ found, address, flags }) =>
      renderRefReport(found.report, flags['--json'], {
        prop: address.prop,
        findings: found.unreported,
      }),
  },
  {
    accepts: 'prop',
    kind: 'plan',
    name: 'rename-prop',
    arity: 2,
    checks: true,
    usage: 'refactor rename-prop <file>#<Type>.<prop> <newName>',
    plan: ({ address, found, read, positionals }) =>
      planRenameProp({ address, found, newName: positionals[1] ?? '', read }),
    after: ({ engine, read, address, found, positionals }, plan) =>
      renameMergeRefusal({
        engine,
        read,
        address,
        newName: positionals[1] ?? '',
        before: found,
        plan,
      }),
  },
  {
    accepts: 'prop',
    kind: 'plan',
    name: 'remove-prop',
    arity: 1,
    checks: true,
    usage: 'refactor remove-prop <file>#<Type>.<prop>',
    plan: ({ address, found, read }) => planRemoveProp({ address, found, read }),
  },
  {
    accepts: 'symbol',
    kind: 'plan',
    name: 'params-to-object',
    arity: 1,
    checks: true,
    usage: 'refactor params-to-object <file>#<function>',
    plan: ({ address, found, read }) => planParamsToObject({ address, found, read }),
  },
];
