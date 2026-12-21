# Spike: a TypeScript 7.1 content mapper for `.wesl`

Branch `wesl-mapper-spike` (off `pipelines-as-data-migration`). Throwaway code; this doc is the deliverable.
TS 7.1.2 installed as the `typescript-native` alias (`npm i -D typescript-native@npm:typescript@7.1.2`); `typescript` 6.0.3 and the real tsconfigs untouched.

## Verdict: adopt after X

It works: types, hover and go-to-definition into the `.wesl` all behave, and a wrong binding name fails the check. It costs one import-specifier migration and a CI gate change.

X, in order:
1. CI's type gate must run the 7.1 binary with `--runExternalCode` (TS 6.x cannot run a mapper, and a loose `declare module '*.wesl'` fallback is not enough for it; see Q6). That makes TS 7.1 the gate, not just the inner loop.
2. The mapper picks the nearest `wesl.toml` (the repo has five); the spike hard-codes the root one.
3. Add `contentMappers` to `tsconfig.tools.json` too (it includes `src`, and does not inherit the spike config).
4. Cache links in the mapper (spike: 327 serial links, about +0.5 to 1 s per run).

## What was built

- `packages/wesl-content-mapper/`: Node, stdio JSON-RPC, manifest `typescript.contentMapper { exec: ["node","./launch.mjs"], extensions: [".wesl"], dynamicConfig: true }`. `launch.mjs` registers `tsx` so the mapper can import the repo's own extensionless `tools/utils/wesl/*` and `loadWeslProject`. Needs `npm install` once so the workspace symlink in `node_modules/@skymap` exists; before that the host says `TS18075: content mapper package could not be resolved`.
- `transform` links the file with its imports (`loadWeslProject` + `link`, source text of the file under transform replaces the disk copy), runs the existing `weslBoundStructs` / `weslBindings`, and emits
  `declare const shader: ShaderSource & { readonly structs: …; readonly bindings: … }; export default shader;`. The type text is produced by `shaderTypeBody`, extracted from `weslStructsDts.ts` (generator output unchanged: `npm run wesl-types` leaves `weslStructs.generated.d.ts` byte-identical).
- Mappings (`SpanMapKind.Alias`, kind 2): each binding name maps to its `var name` in the `.wesl`; each field of a struct declared in the same file maps to its field. `openProject` returns `watchedFiles` = `wesl.toml` + every `.wesl`, `configIdentity` = sha1 of their sources.
- `tsconfig.wesl-spike.json` = `extends ./tsconfig.json` + `contentMappers: [{ package: "@skymap/wesl-content-mapper", extensions: [".wesl"] }]`.
- Converted by hand: the earth and black-hole-lensing layouts, pipelines and uniforms (6 files, imports `….wesl?static` to `….wesl`). All other 330 imports keep `?static` and the generated `.d.ts`, so the two routes coexist.

Protocol facts learned: framing is LSP-style `Content-Length` headers (like the sample); `initialize` must answer `positionEncoding` + `diagnosticSource`; with `dynamicConfig` a non-empty `configIdentity` is required.

## 1. Does `./x.wesl?static` reach the mapper?

No. Evidence: the same tree with the generated `.d.ts` excluded and the mapper configured, all imports still `?static`:

```
$ tsc --runExternalCode -p tsconfig.wesl-spike.json     (generated d.ts excluded)
src/layers/blackHoles/.../blackHoleLensingLayout.ts(2,20): error TS2307: Cannot find module '…/vertex.wesl?static' or its corresponding type declarations.
…  (mapper log: file never created, i.e. process never spawned)
```

The host only maps a module specifier that resolves to a file whose name ends in a mapped extension; `?static` makes the on-disk name `vertex.wesl?static`, which resolves to nothing. After dropping `?static` in 6 files the mapper log shows:

```
<- initialize / <- openProject / <- transform ×N
transform bodies/earth/fragment.wesl: 8 mappings
transform bodies/earth/vertex.wesl: 1 mappings
transform bodies/blackHoleLensing/fragment.wesl: 4 mappings
```

Workarounds for keeping `?static` (paths, `moduleSuffixes`, `declare module` + `with { type }`) were not pursued: a `declare module '*?static'` would be the ambient route the mapper exists to replace, and `moduleSuffixes` only appends suffixes to the path, it cannot strip a query. So the specifier changes to plain `./x.wesl` (see Q7 for the build side).
(Also observed: the host transforms every `.wesl` under the project's `include`, not only imported ones; 327 transforms per run.)

## 2. Type-check equals today

```
BEFORE  tsc 7.1.2 --noEmit -p tsconfig.json   (6 imports ?static, generated d.ts)      exit=0
AFTER   tsc --runExternalCode -p tsconfig.wesl-spike.json (6 imports plain .wesl)       exit=0
        (the real tsconfig.json on the converted tree: TS2307 on all 10 imports, as expected)
```

Deliberate wrong binding name (draw call, key `skyTex` -> `skyTexx`):

```
src/layers/blackHoles/lensing/render/draw/drawBlackHoleLensing.ts(27,7): error TS2561: Object literal may only specify known properties, but 'skyTexx' does not exist in type '{ readonly uniforms: GPUBuffer | GPUBufferBinding; readonly lutTex: GPUTexture | GPUTextureView; readonly skyTex: GPUTexture | GPUTextureView; readonly skySampler: GPUSampler; }'. Did you mean to write 'skyTex'?
```

And the other direction, `.wesl` var `skyTex` renamed `skyTexture` with the draw call unchanged:

```
drawBlackHoleLensing.ts(27,7): error TS2353: Object literal may only specify known properties, and 'skyTex' does not exist in type '{ … readonly skyTexture: GPUTexture | GPUTextureView; … }'.
```

(Note: the brief's `bindGroup(…, { earthTexture })` call does not exist in this branch: Earth goes through `mapLayers`; the black-hole draw is the real `bindGroup` caller.)

## 3. Language server (`tsc --lsp --stdio`)

Gotchas first. The LSP takes no `--runExternalCode` flag (`flag provided but not defined`); it is enabled by `initializationOptions: { runExternalCode: true }` in the `initialize` request. And the LSP reads the nearest `tsconfig.json`, not `tsconfig.wesl-spike.json`, so for this run I temporarily added `contentMappers` to the root tsconfig (reverted). Without it the hover is `NamedBindGroupLayout<any>`.

Hover on `EARTH_LAYOUT` (earthLayout.ts:6:14), reply:

```
const EARTH_LAYOUT: NamedBindGroupLayout<{
    readonly uniforms: { readonly binding: 0; readonly kind: "uniform"; readonly type: "EarthSurfaceUniforms"; };
    readonly earthSampler: { readonly binding: 1; readonly kind: "sampler"; readonly type: "filtering"; };
    readonly earthTexture: { readonly binding: 2; readonly kind: "texture"; readonly viewDimension: "2d"; readonly sampleType: "float"; readonly multisampled: false; };
    … materialTexture 3, nightTexture 4, normalTexture 5, cloudTexture 6, horizonTexture 7 …
} & ...>
Binding 0 uniforms, 1 sampler, then one texture per map kind: the `mapLayers` contract …
```
(1007 ms for the first request, cold project.)

Definition on the `skyTex:` key of the `bindGroup(…)` call (drawBlackHoleLensing.ts:27:7) lands in the WGSL:

```
"targetUri": ".../src/services/gpu/shaders/bodies/blackHoleLensing/fragment.wesl",
"targetSelectionRange": { "start": {"line":16,"character":26}, "end": {"line":16,"character":32} }
```
line 17 of the file is `@group(0) @binding(2) var skyTex: texture_cube<f32>;`, columns 26..32 are exactly `skyTex`. Same for `lutTex` (line 16). Definition on the import specifier `…/earth/vertex.wesl` goes to the file, 0:0.

Limit: a binding or field declared in a *lib* module (e.g. `EarthSurfaceUniforms` is in `lib/sphere.wesl`) has no span in the file being transformed, so definition on `EARTH_SURFACE_UNIFORMS`' fields returns `[]`. A segment can only map into the transformed file, so cross-file definition is not expressible. Struct fields only map when the struct is declared in the same `.wesl`.

## 4. Lib-struct change

CLI (`tsc --runExternalCode`, no incremental): edit `lib/sphere.wesl`, `EarthSurfaceUniforms.roughnessBase: f32` to `vec2<f32>`, the dependants fail in the same run, 2.1 s total:

```
src/layers/body/earth/passes/earthPass.ts(72,11): error TS2322: Type 'number' is not assignable to type 'Float32Array<ArrayBufferLike> | readonly [number, number]'.
tests/layers/body/earth/render/earthRenderer.test.ts(78,27): error TS2345: … Types of property 'roughnessBase' are incompatible.
```

LSP: same edit on disk plus `workspace/didChangeWatchedFiles`; hover on `EARTH_SURFACE_UNIFORMS` before / after:

```
(1186 ms cold)  readonly roughnessBase: number;
(759 ms)        readonly roughnessBase: readonly [number, number] | Float32Array;   <- first request after the edit waits for the re-transform
(104 ms)        same
```
The dependants update, about 0.8 s after the file-watch event. It follows disk, so an unsaved edit in a lib `.wesl` is not seen until saved. (`watchedFiles` change -> `configIdentity` changes -> the host reopens the project, i.e. re-transforms all 327.)

## 5. Cost

`tsc --noEmit` on the src project, TS 7.1.2, wall seconds, 3 runs each:

| | run 1 | run 2 | run 3 | note |
|---|---|---|---|---|
| before (real tsconfig, generated d.ts, `?static`) | 1.50 | 1.68 | 1.67 | |
| after (mapper on, 6 imports converted, generated d.ts still there) | 2.11 | 2.44 | 2.79 | +0.5 to 1.1 s |

The first uncached spike run was 5.5 s: it re-read all 327 files for every transform; caching `loadWeslProject` per project (done) cut it to the numbers above. The remaining cost is 327 serial `link()` calls in the mapper (it also transforms shaders nothing imports). Mapper process RSS peaked 176 MB. The mapper costs this even though only 4 shaders are converted: after a full migration the generated `.d.ts` (257 KB, 176 `declare module`, still fully parsed today) would go, which the spike could not measure. `npm run typecheck:fast` also runs the tools project and the site check; only the first two projects need the mapper.

## 6. The 6.x consumers

- `tsc` 6.0.3 on the converted tree: `TS2307 Cannot find module '…/vertex.wesl'` for all 10 imports, plus knock-on `TS18046 'x' is of type 'unknown'` in tests. It ignores the unknown `contentMappers` key silently. So today's CI gate (`tsc` 6) fails; it cannot run a mapper.
- A fallback `declare module '*.wesl' { const shader: ShaderSource & { structs: {[k:string]: any}; bindings: {[g:number]: {[n:string]: any}} } }` clears TS2307 but TS 6 still fails: `bindGroupLayoutOf(…, { lutTex: { sampleType } })` -> `TS2353 … 'sampleType' does not exist in type '{ readonly visibility?: number }'` and `TS18046` in earth tests. The generic layout types need real per-shader types, so a tiny fallback cannot make the 6.x gate pass; it has to be skipped or loosened further.
- Typed ESLint (`projectService`): `npx eslint --max-warnings 0` on four converted files: exit 0 both with and without any `.wesl` declaration (the config has no `no-unsafe-*`, so an error-typed import is silent). ESLint keeps working; it just sees `any`/error types for shaders.
- `astro check` (website package): no `.wesl` imports in website code (only prose mentions); unaffected.
- `move-files`: unaffected. Moving a converted file rewrote its `.wesl` specifiers correctly (`'../../../../../services/…/vertex.wesl'` gained one `../`), exactly like a `?static` file does (verified on `keplerUniforms.ts`); moves reverted.
- So only the type gate needs the mapper. TS 6.x tooling (eslint, astro check, move-files) is fine without the generated file.

## 7. Vite / Vitest

All 340 `.wesl` imports in TS are `?static`; there is no raw `.wesl` import, `?raw`, or `?link` anywhere. The 5 `wesl.toml` projects (root, mcpm-workbench, flow-workbench, galaxy-renderer, scene-workbench) each use the same plugin.

Change needed, tried: `STATIC_ID` in `weslStaticPlugin.ts` from `…\.wesl\?static$` to `…\.wesl(\?static)?$`, and `minifyStaticWgslPlugin` (`id.endsWith('?static')`) to also take `.wesl`. Before the change: vitest on the converted code fails with rolldown parse errors ("tries to parse .wesl as JavaScript", the vitest.config comment's warning). After:

```
$ npx vitest run tests/layers/body/earth tests/layers/blackHoles tests/tools/utils/{vite,wgsl,wesl} tests/utils/gpu
 Test Files  1 failed | 25 passed (26)      Tests  1 failed | 96 passed (97)
 FAIL weslStaticPlugin > leaves every other id to the rest of the pipeline   (expects a plain .wesl id to return null; that is now the point)
```
Earth and lensing tests pass. A real migration drops the `?static` alternative and updates that one test. The dev `hotUpdate`, vitest cache-key and `watchChange` paths all key off `STATIC_ID`, so they follow. `vite build` was not run in the spike.

## Migration cost (if adopted)

Files and steps:
1. Mechanical: rewrite the 340 `?static` specifiers in about 217 files to plain `.wesl` (`src` 192, `tests` 13, `tools` 10, `mcpm-workbench` 12). `sed` is enough; `move-files` is not involved.
2. `weslStaticPlugin` + `minifyStaticWgslPlugin` + the one plugin test (tiny).
3. Promote `packages/wesl-content-mapper` (nearest-`wesl.toml` lookup, link cache, `tsx` launcher or build step), add `contentMappers` to `tsconfig.json` and `tsconfig.tools.json`.
4. Delete `tools/wesl/writeStructTypes.ts`, `generateWeslStructTypes`, the 257 KB `weslStructs.generated.d.ts` and its staleness test; keep `shaderTypeBody`.
5. Docs: `wesl-shaders` skill, `docs/RENDERER.md`, `.claude/rules/renderers.md`, ADR 0018 mention `?static`.

## What it would change in CI

- Type gate: from `tsc` (6.0.3) to `tsc 7.1 --runExternalCode` for the src and tools projects (in `typecheck`, `build`, CI). `--runExternalCode` runs repo code as a child process on every check; fine for a local workspace package, worth saying out loud in the security notes.
- The "generated d.ts is stale" test and the `wesl-types` step disappear.
- The mapper is cached by `configIdentity` in `.tsbuildinfo`; editing mapper code needs a version bump or `--force` to take effect (the manifest identity is name+version), a real footgun for the spike-to-product path.
- Editors: VS Code needs the TS 7 extension and a companion call to `registerContentMappers` or a workspace tsconfig with `contentMappers`; the LSP only picks up the root `tsconfig.json` nearest the file.

## Caveats of the spike

Struct field spans only for same-file structs; no nearest-toml lookup; serial links; no `diagnostics` returned when `link` fails (it logs and emits empty types, which makes every use a type error: arguably right); LSP verified through a scripted client, not VS Code.
