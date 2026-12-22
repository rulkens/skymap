import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { devWatchIgnored } from '../../../../tools/utils/vite/devWatchIgnored';

type IgnoreProbe = { _isIgnored(path: string): boolean };

const servers: ViteDevServer[] = [];
afterEach(() => Promise.all(servers.splice(0).map((s) => s.close())));

/** Vite's own watcher decides, so this tests the matcher the dev server really uses. */
async function isIgnored(root: string, file: string, ignored: string[]) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, watch: { ignored } },
  });
  servers.push(server);
  return (server.watcher as unknown as IgnoreProbe)._isIgnored(file);
}

describe('devWatchIgnored', () => {
  const main = realpathSync(mkdtempSync(join(tmpdir(), 'watch-ignored-')));
  const worktree = join(main, '.claude/worktrees/x');
  const file = join(worktree, 'src/a.ts');

  it('the main server ignores agent worktrees', async () => {
    expect(await isIgnored(main, file, devWatchIgnored(main))).toBe(true);
    expect(
      await isIgnored(main, join(main, '.agents/worktrees/x/src/a.ts'), devWatchIgnored(main)),
    ).toBe(true);
  });

  it('a worktree server watches its own sources', async () => {
    expect(await isIgnored(worktree, file, devWatchIgnored(worktree))).toBe(false);
  });

  it('the old unanchored globs ignored a worktree server own files', async () => {
    expect(await isIgnored(worktree, file, ['**/.claude/**', '**/.agents/**'])).toBe(true);
  });
});
