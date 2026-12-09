import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { SUBCOMMANDS } from '../../../tools/refactor/subcommands';
import { validateOp } from '../../../tools/utils/refactor/validateOp';

const ROOT = process.cwd();

function check(name: string, ...positionals: string[]) {
  const row = SUBCOMMANDS.find((candidate) => candidate.name === name)!;
  return validateOp(SUBCOMMANDS, { row, positionals, root: ROOT, batch: false });
}

describe('refactor CLI arguments', () => {
  it("names the subcommand that is missing its address, not 'refs'", () => {
    const bad = check('inline');
    expect(bad?.kind).toBe('usage');
    expect(bad?.message).toContain('refactor inline: missing arguments');
  });

  it('reports a missing <dest.ts> before any preview', () => {
    const bad = check('extract', 'tools/utils/refactor/parseTs.ts#parseTs');
    expect(bad?.kind).toBe('usage');
    expect(bad?.message).toContain('refactor extract: missing arguments');
  });

  it('a symbol row refuses a property address and names rename-prop', () => {
    const bad = check('rename', 'src/shape.ts#Shape.radius', 'size');
    expect(bad?.kind).toBe('usage');
    expect(bad?.message).toContain("refactor rename: 'src/shape.ts#Shape.radius' is a property");
    expect(bad?.message).toContain('rename-prop');
  });

  it('refuses a file that does not exist, once', () => {
    const bad = check('refs', 'src/does/not/exist.ts#nothing');
    expect(bad?.kind).toBe('refusal');
    expect(bad?.message.match(/does not exist/g)).toHaveLength(1);
  });

  it('accepts a well-formed address', () => {
    expect(check('refs', 'tools/utils/refactor/parseTs.ts#parseTs')).toBeNull();
  });

  // Bin to main wiring: the exit code, stderr and stdout that users see. Arguments fail
  // before the engine opens, so each spawn costs only tsx startup.
  const spawnCli = (...args: string[]) =>
    spawnSync('npx', ['tsx', 'tools/refactor/refactor.ts', ...args], { encoding: 'utf8' });

  it('the CLI exits 1 with the subcommand usage on missing arguments', () => {
    const run = spawnCli('inline');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('refactor inline: missing arguments');
    expect(run.stderr).toContain('Usage: refactor');
  });

  it('the CLI refuses a missing file once, exit 1, before any preview', () => {
    const run = spawnCli('refs', 'src/does/not/exist.ts#nothing');
    expect(run.status).toBe(1);
    expect(run.stderr.match(/does not exist/g)).toHaveLength(1);
    expect(run.stdout).toBe('');
  });
});
