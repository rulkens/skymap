import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('tools/dev/check-emails.sh');

// Under a git hook, inherited GIT_* would point every git call at the outer repo.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

// Joined at run time, or the check would flag this file.
const address = (domain: string) => ['someone', domain].join('@');

describe('check-emails.sh', () => {
  let repo: string;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'check-emails-'));
    execFileSync('git', ['init', '-q'], { cwd: repo, env: ENV });
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  const check = (...domains: string[]) => {
    writeFileSync(join(repo, 'notes.md'), domains.map(address).join('\n'));
    execFileSync('git', ['add', 'notes.md'], { cwd: repo, env: ENV });
    return spawnSync(SCRIPT, { cwd: repo, env: ENV, encoding: 'utf8' });
  };

  it('fails on a disallowed address without printing it', () => {
    const domain = ['private', 'net'].join('.');
    const { status, stdout } = check(domain);
    expect(status).toBe(1);
    expect(stdout).toContain(`notes.md:1: ${domain}`);
    expect(stdout).not.toContain(address(domain));
  });

  it('passes allowed domains and their subdomains', () => {
    expect(check('example.com', 'mail.stsci.edu', 'sender.test').status).toBe(0);
  });

  it.each([['notexample', 'com'].join('.'), ['example.com', 'evil', 'net'].join('.')])(
    'fails on the lookalike %s',
    (domain) => {
      expect(check(domain).status).toBe(1);
    },
  );
});
