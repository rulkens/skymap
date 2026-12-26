---
name: wt-close
description: Use after a worktree's PR merges — close out the worktree session end-to-end: stop its dev server, remove only the worktrees this effort created, return to main, and fast-forward it. Triggers like "/wt-close", "cleanup the worktree", "close this worktree and get latest main".
---

# `/wt-close` — post-merge worktree close-out

Retires a `/wt` worktree after its PR squash-merged, without touching another
session's work. The order and the guards are the skill.

## Preconditions

- The PR is **MERGED** (`gh pr view <n> --json state`); if not, stop. After a
  squash the branch's commits are not ancestors of main, so PR state is the
  truth, not `git branch --merged`.
- You are in the session `EnterWorktree` created. A manually created worktree
  needs `tools/dev/cosmomap-wt-clean.sh` from main instead.

## Steps

1. **Stop the dev server.** `TaskStop` it if this session started it. Otherwise
   check the port's owner (`lsof -nP -iTCP:<port> -sTCP:LISTEN`) before killing
   anything: it may be another worktree's.

2. **Remove only this effort's worktrees.** `git worktree list`; stale
   `agent-*` entries usually belong to other sessions. Write this branch's SHAs
   to a file (`git log --format=%H <base>..<head> > <scratchpad>/branch-shas.txt`)
   and grep each candidate's HEAD against it. A match is ours: `git worktree
   remove` it and delete its `worktree-agent-*` branch. Report the rest and
   leave them. Never touch a `locked` entry (an active session).

3. **Verify the worktree is clean.** `git status --short` must be empty. The
   gitignored `.superpowers/sdd/` workspace is deleted with the worktree, so
   its ledger must already be archived (`/feature-done` did that).

4. **Exit and remove.** `ExitWorktree` with `action: "remove"`. A refusal of
   "N commits would be discarded" is expected after a squash: re-invoke with
   `discard_changes: true`. A refusal listing uncommitted files means
   something wasn't landed: stop.

5. **Fast-forward main.** `git pull --ff-only`. If a dirty file blocks it
   (other sessions leave edits on main), never bare-stash, because the stash
   stack is shared: `git stash push -m "<unique-tag>" <file>`, capture the SHA
   (`git stash list --format='%H %gs'`), pull, `git stash apply <sha>` (not
   pop), then re-find the entry by tag and `git stash drop stash@{n}`.

6. **Retire the effort's memory**, if it has one. `MEMORY.md` is loaded into
   every session, so a shipped effort leaves it; never mark a line "SHIPPED"
   and keep it.
   - Delete the effort's line from `MEMORY.md`.
   - Move what is still open and not in `docs/BACKLOG.md`, the specs or the
     code (unruled items, binding rulings, traps) into ONE bullet of at most
     ~3 lines in `project_loose_ends_shipped.md`. No PR history, SHAs, merge
     dates or "worktree removed" notes: git holds those.
   - Delete the effort's memory file. Keep it only when it holds more than
     the bullet can carry, linked from the bullet (`[[name]]`).
   - Follow-up work that is a new effort keeps an index line: one short
     clause saying what is next.

7. **Report**, after `session_progress` phase `done` (if available). At most
   five short lines, and only the ones that apply: PR + squash SHA, main's new
   HEAD, worktrees left behind (with owners), dirty files preserved in step 5,
   memory leftovers moved. No narration of the steps.

## Anti-patterns

- **Don't purge unattributed worktrees.** Another session's in-flight worktree
  looks just as stale; step 2's SHA check is the only safe test.
- **Don't skip straight to `discard_changes: true`.** The refusal text is what
  tells squash-merged commits from unlanded work.
- **Don't assume closing the tmux window removed the worktree.** It never does.
- **Don't `cp` over existing files.** The shell aliases `cp -i`, which hangs a
  non-interactive call; use `/bin/cp -f`.

## Related

- `/wt` creates the worktree this skill retires.
- `/feature-done` runs before this: DoD gate, ledger archive, completion moves.
- `tools/dev/cosmomap-wt-clean.sh` — interactive purge across all efforts.
