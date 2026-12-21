# Unused imports and locals are not flagged

Owner ruling (2026-12-21): its own PR after #1232.

**Problem.** Neither eslint nor `tsc` reports an unused import or local. `tsc --noUnusedLocals` finds 172 today; many are a leftover `scratch` import in renderers.

**Steps.**
1. Choose the check: the `tsc` flag (`noUnusedLocals` in both tsconfigs) or `@typescript-eslint/no-unused-vars`.
2. Fix the 172 hits (`--fix` clears most imports).
3. Keep the gate fast: measure `typecheck:fast` and the lint step before and after.
