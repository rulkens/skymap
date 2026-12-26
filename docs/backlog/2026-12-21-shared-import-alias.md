# `@cosmomap/shared` import alias

Owner ruling (2026-12-21): its own PR after #1232.

**Problem.** The workspace package is named `@cosmomap/shared` (`packages/shared/package.json`), but nothing resolves that name: no tsconfig `paths`, no importers. 1535 files reach `packages/shared` by a deep relative path, e.g. `../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec` (the IDE flags it as shortenable).

**Steps.**
1. `paths` for `@cosmomap/shared/*` in `tsconfig.json` and `tsconfig.tools.json`; matching `resolve.alias` in the vite and vitest configs.
2. `move-files` and `refactor` resolve the alias (they rewrite specifiers today by relative path).
3. Update the "deep relative imports" convention (`CLAUDE.md`, `.claude/rules/`, any `tests/conventions` check that parses relative specifiers).
4. Codemod the 1535 files; `typecheck`, `typecheck:fast` and the full suite as the gate.
