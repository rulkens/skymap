import { join } from 'node:path';

/**
 * Agent worktrees under `<root>/.claude/worktrees` (`.agents` is a symlink to it) have their own
 * node_modules and tsconfigs; watching them exhausted the main dev server's heap. Anchored to
 * `root` because an unanchored dot-claude glob also matches a worktree server's own files, so
 * it served stale transforms with no HMR.
 */
export function devWatchIgnored(root: string): string[] {
  return [join(root, '.claude'), join(root, '.agents')];
}
