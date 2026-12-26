#!/usr/bin/env node
/**
 * refactor: the symbol-level refactoring CLI. `refs`, `rename`, `delete`, the property
 * rows (`prop-refs`, `rename-prop`, `remove-prop`) and `params-to-object` run on the
 * TypeScript 7 engine; `extract` and `inline` still run on ts-morph, imported only for
 * their rows. Moving files is `npm run move-files`, not a subcommand here.
 *
 * Each op asks the engine once; every row works from that answer. A `plan` row returns a
 * plan and the driver folds each into an in-memory overlay, so a batch (`--manifest`) sees
 * its earlier entries and writes once, after the last, or not at all on a refusal or
 * under `--dry`. Behaviour lives in `tools/utils/refactor/`.
 */

import { parseFlags } from '../utils/cli/args';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import type { Project } from 'ts-morph';
import { listProjectFiles } from '../../packages/move-files/src/listProjectFiles';
import { readSnapshot } from '../../packages/move-files/src/readSnapshot';
import { collectPropRefs } from '../utils/refactor/collectPropRefs';
import { collectRefs } from '../utils/refactor/collectRefs';
import { checkRun } from '../utils/refactor/checkRun';
import { closeEngine } from '../utils/refactor/engine/closeEngine';
import { ENGINE_PROJECTS } from '../utils/refactor/engine/ENGINE_PROJECTS';
import { openEngine } from '../utils/refactor/engine/openEngine';
import { syncOverlay } from '../utils/refactor/engine/syncOverlay';
import { foldPlan } from '../utils/refactor/foldPlan';
import { normaliseAddress } from '../utils/refactor/normaliseAddress';
import { parseTarget } from '../utils/refactor/parseTarget';
import { overlaidTexts } from '../utils/refactor/overlaidTexts';
import { readManifest } from '../utils/refactor/readManifest';
import { renderRefReport } from '../utils/refactor/renderRefReport';
import { renderTypeErrors } from '../utils/refactor/renderTypeErrors';
import { writePlan } from '../utils/refactor/writePlan';
import {
  DOC_TO_DECLARATION_USAGE,
  runDocToDeclaration,
} from '../utils/refactor/runDocToDeclaration';
import { SUBCOMMANDS } from './subcommands';
import { validateOp } from '../utils/refactor/validateOp';
import type { DiskView } from '../@types/refactor/DiskView';
import type { Finding } from '../@types/refactor/Finding';
import type { LegacyInput } from './@types/LegacyInput';
import type { OpContext } from './@types/OpContext';
import type { Overlay } from '../@types/refactor/Overlay';
import type { OverlayChanges } from '../@types/refactor/OverlayChanges';
import type { Plan } from '../@types/refactor/Plan';
import type { PlanResult } from '../@types/refactor/PlanResult';
import type { PropAddress } from '../@types/refactor/PropAddress';
import type { RefReport } from '../@types/refactor/RefReport';
import type { SymbolAddress } from '../@types/refactor/SymbolAddress';
import type { RunBase } from './@types/RunBase';
import type { Subcommand } from './@types/Subcommand';

const FLAG_SCHEMA = {
  '--dry': 'bool',
  '--json': 'bool',
  '--no-file-rename': 'bool',
  '--no-check': 'bool',
} as const;

const USAGE = `Usage: refactor <subcommand> <args...> [--dry] [--json]

${SUBCOMMANDS.map((row) => `  ${row.usage}`).join('\n')}
  ${DOC_TO_DECLARATION_USAGE}

Batch form (any subcommand): refactor <subcommand> --manifest <ops.json>`;

function refuse(message: string): false {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
  return false;
}

// Argument errors throw before anything runs, so a batch aborts before it writes. One
// engine query serves the preview and the row.
async function runOp(row: Subcommand, base: RunBase, context: OpContext): Promise<boolean> {
  const parsed = parseTarget(base.positionals[0] ?? '');
  if (row.accepts === 'prop' && parsed.kind === 'prop') {
    const { file, typeName, prop } = parsed;
    return runPropOp(row, { file, typeName, prop }, base, context);
  }
  if (row.accepts === 'symbol' && parsed.kind === 'symbol') {
    return runSymbolOp(row, { file: parsed.file, symbol: parsed.symbol }, base, context);
  }
  throw new Error('unreachable: validateOp checks the address kind before the engine opens');
}

// A legacy row's preview shows the references as they stand BEFORE it mutates, and in a
// batch the disk may no longer hold what ts-morph does, so there a preview that cannot be
// built is skipped.
async function runSymbolOp(
  row: Subcommand & { accepts: 'symbol' },
  typed: SymbolAddress,
  base: RunBase,
  context: OpContext,
): Promise<boolean> {
  const target = base.positionals[0] ?? '';
  const normal = normaliseAddress(base.engine.root, typed);
  const found = normal.ok
    ? collectRefs({ address: normal.address, engine: base.engine, read: base.read })
    : normal;

  if (!found.ok) {
    if (row.kind !== 'legacy' || !context.batch) return refuse(found.refusal);
    process.stdout.write(`preview unavailable: ${found.refusal}\n`);
    const empty = { target, refs: [], fileCount: 0, testCount: 0 };
    await runLegacy(row, base, context, typed, empty);
    return true;
  }

  const address = normal.ok ? normal.address : typed;
  const run = { ...base, address, found };
  if (row.kind === 'report') {
    process.stdout.write(`${row.report(run)}\n`);
    return true;
  }
  if (row.kind === 'plan') return acceptPlan(row.plan(run), found.report, base, context);
  process.stdout.write(`${renderRefReport(found.report, base.flags['--json'])}\n`);
  await runLegacy(row, base, context, typed, found.report);
  return true;
}

async function runPropOp(
  row: Subcommand & { accepts: 'prop' },
  typed: PropAddress,
  base: RunBase,
  context: OpContext,
): Promise<boolean> {
  const normal = normaliseAddress(base.engine.root, typed);
  if (!normal.ok) return refuse(normal.refusal);
  const found = collectPropRefs({
    address: normal.address,
    engine: base.engine,
    read: base.read,
    texts: context.texts,
  });
  if (!found.ok) return refuse(found.refusal);
  const run = { ...base, address: normal.address, found: found.found };
  if (row.kind === 'report') {
    process.stdout.write(`${row.report(run)}\n`);
    return true;
  }
  const { after } = row;
  return acceptPlan(
    row.plan(run),
    found.found.report,
    base,
    context,
    { prop: normal.address.prop, findings: found.found.unreported },
    after && ((plan) => after(run, plan)),
  );
}

// A plan row's preview follows its acceptance, and only when something references the
// target, since a refusal carries its own list.
function acceptPlan(
  result: PlanResult,
  report: RefReport<string>,
  base: RunBase,
  context: OpContext,
  untracked?: { prop: string; findings: readonly Finding[] },
  after?: (plan: Plan) => readonly string[],
): boolean {
  if (!result.ok) return refuse(result.refusals.join('\n'));
  if (report.refs.length > 0) {
    process.stdout.write(`${renderRefReport(report, base.flags['--json'], untracked)}\n`);
  }
  context.apply(result.plan);
  if (after) {
    context.settle();
    const refusals = after(result.plan);
    if (refusals.length > 0) return refuse(refusals.join('\n'));
  }
  context.findings.push(...result.plan.findings);
  return true;
}

async function runLegacy(
  row: Subcommand & { kind: 'legacy' },
  base: RunBase,
  context: OpContext,
  address: SymbolAddress,
  report: LegacyInput['report'],
): Promise<void> {
  await row.run({
    project: await context.project(),
    address,
    positionals: base.positionals,
    flags: base.flags,
    report,
  });
}

// The generic names a run touches: each entry's property or symbol, and the new name.
function runNames(row: Subcommand, ops: readonly (readonly string[])[]): readonly string[] {
  const names = new Set<string>();
  for (const [target = '', replacement] of ops) {
    const parsed = parseTarget(target);
    names.add(parsed.kind === 'prop' ? parsed.prop : parsed.symbol);
    if (row.arity > 1 && replacement !== undefined) names.add(replacement);
  }
  return [...names];
}

function entryToPositionals(entry: unknown): readonly string[] {
  if (Array.isArray(entry) && entry.every((arg) => typeof arg === 'string')) {
    return entry as readonly string[];
  }
  throw new Error('Each manifest entry must be an array of string arguments.');
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const name = argv[0];
  if (name === 'doc-to-declaration') return runDocToDeclaration(argv);
  const row = SUBCOMMANDS.find((candidate) => candidate.name === name);
  if (row === undefined) {
    const lead =
      name === undefined
        ? 'refactor: missing subcommand.'
        : `refactor: unknown subcommand '${name}'.`;
    process.stderr.write(`${lead}\n${USAGE}\n`);
    process.exitCode = 1;
    return;
  }

  const flags = parseFlags(argv, FLAG_SCHEMA);
  const root = realpathSync.native(process.cwd());
  const manifest = readManifest(argv);
  const ops =
    manifest === null
      ? [argv.slice(1).filter((arg) => !arg.startsWith('--'))]
      : manifest.map(entryToPositionals);
  // Before the engine opens (~10 s): a typo in the arguments fails at once.
  for (const positionals of ops) {
    const bad = validateOp(SUBCOMMANDS, { row, positionals, root, batch: manifest !== null });
    if (bad?.kind === 'usage') throw new Error(bad.message);
    if (bad) {
      refuse(bad.message);
      return;
    }
  }
  const engine = openEngine({ root, projects: ENGINE_PROJECTS });
  try {
    // ts-morph costs ~0.6 s to import and more to load the repo, so only a legacy row
    // pays: its planners and the project load are imported on demand.
    let loaded: Project | undefined;
    const project = async (): Promise<Project> => {
      const { loadRefactorProject } = await import('../utils/refactor/loadRefactorProject');
      return (loaded ??= loadRefactorProject());
    };
    const overlay: Overlay = { texts: engine.overlay, moves: [], deletes: engine.removed };
    let snapshot: ReturnType<DiskView['snapshot']> | undefined;
    const disk: DiskView = {
      read: (file) => readFileSync(file, 'utf8'),
      snapshot: () => (snapshot ??= readSnapshot(listProjectFiles(root))),
    };
    const read = (file: string): string => engine.overlay.get(file) ?? disk.read(file);
    const exists = (file: string): boolean =>
      !engine.removed.has(file) && (engine.overlay.has(file) || existsSync(file));
    const findings: Finding[] = [];
    // Folding and the engine resync cost seconds on a file move, so each happens only
    // when something reads its result: the resync before a next entry, the fold before
    // that or before the write.
    // A checking row needs the last fold and a sync too, even under --dry.
    const check = row.checks && !flags['--no-check'];
    const verifies = row.kind === 'plan' && row.accepts === 'prop' && row.after !== undefined;
    let last = false;
    let unsynced: OverlayChanges | undefined;
    const context: OpContext = {
      project,
      findings,
      batch: manifest !== null,
      texts: () => overlaidTexts(disk.snapshot().texts, engine),
      apply: (plan: Plan) => {
        if (!(last && flags['--dry'] && !check && !verifies)) {
          unsynced = foldPlan(plan, overlay, disk);
        }
      },
      settle: () => {
        if (unsynced) syncOverlay(engine, unsynced);
        unsynced = undefined;
      },
    };
    for (const [index, positionals] of ops.entries()) {
      last = index === ops.length - 1;
      if (unsynced) syncOverlay(engine, unsynced);
      unsynced = undefined;
      if (!(await runOp(row, { engine, read, exists, positionals, flags }, context))) return;
    }
    const names = runNames(row, ops);
    const checked = checkRun({ enabled: check, engine, unsynced, texts: context.texts, names });
    if (checked && checked.errors.length > 0) {
      process.stderr.write(`${renderTypeErrors(checked.errors, root)}\n`);
      process.stderr.write(
        'Nothing written. Fix the sites above, add the twin to a --manifest, or pass --no-check.\n',
      );
      process.exitCode = 1;
      return;
    }
    // stderr, so `--json` stays parseable on stdout
    if (checked) {
      process.stderr.write(
        `Type check: 0 errors in ${checked.files.length} files that were changed or mention ${names.join(', ')}.\n`,
      );
    }
    for (const f of findings) process.stdout.write(`${f.file}:${f.line}  ${f.message}\n`);
    if (findings.length > 0) process.exitCode = 1;
    if (flags['--dry']) return;
    if (loaded) await loaded.save();
    const written = writePlan(overlay, root);
    if (written.failed !== null) {
      throw new Error(`Writing stopped at ${written.failed}; ${written.completed.length} done.`);
    }
  } finally {
    closeEngine(engine);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`${message}\n\n${USAGE}\n`);
  process.exitCode = 1;
});
