# WESL types from a TS 7.1 content mapper

Owner ruling (2026-12-21): adopt, as its own PR after #1232.

**What it buys.** Every `.wesl` file becomes a virtual `.ts` module, produced by a TypeScript 7.1 content mapper:
- No `npm run wesl-types` step and no 257 KB `src/@types/weslStructs.generated.d.ts`, so the types can't go stale.
- Go-to-definition on a `bindGroup(…, { skyTex })` key lands on the WGSL variable.

**Evidence.** The spike is `docs/research/2026-12-21-wesl-content-mapper.md`. Its code is on branch `wesl-mapper-spike` (008d2c052): `packages/wesl-content-mapper/` and the `shaderTypeBody` extraction in `weslStructsDts.ts`.

**Steps.**
1. Move the type gate from `tsc` 6.0.3 to `tsc` 7.1 with `--runExternalCode`. TS 6 can't type a plain `.wesl` import, and no fallback `declare module` serves it.
2. Change the mapper:
   - It picks the nearest `wesl.toml`; the repo has five.
   - It caches shader links.
3. Add `contentMappers` to `tsconfig.json` and `tsconfig.tools.json`.
4. Rewrite the `x.wesl?static` imports to `x.wesl` (about 217 files) with `npm run move-files`, which handles the specifiers.
5. `weslStaticPlugin` and `minifyStaticWgslPlugin` accept plain `.wesl` ids.
6. Delete the generator and the generated `.d.ts`.

**Limits.**
- Bindings and structs declared in `shaders/lib/` get no go-to-definition, because a mapping only reaches the file being transformed.
- Type checks take about 0.5 to 1 s longer, and the mapper process uses about 176 MB.
- `--runExternalCode` runs repo code on every check.
