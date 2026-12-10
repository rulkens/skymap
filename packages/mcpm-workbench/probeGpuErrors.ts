/**
 * probeGpuErrors — headless WebGPU *error* probe for the MCPM workbench.
 *
 *   npx tsx packages/mcpm-workbench/probeGpuErrors.ts   # or: npm run mcpm-workbench:probe
 * Structure and infra (own ephemeral-port dev server, chromium-channel launch
 * with a headless-shell fallback, the `requestDevice` monkey-patch, the step
 * queue + settle-frame + drain loop) mirror `tools/galaxy-renderer/probeGpuErrors.ts`
 * — copied for its structure, not its content. It judges nothing about the
 * picture, only what the GPU itself complained about.
 */

import { chromium, type Browser, type Page, type ConsoleMessage } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { createServer as createNetServer } from 'node:net';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { ProbeEnergy } from './@types/view/ProbeEnergy';
import type { RendererId } from './@types/view/RendererId';

const VIEWPORT = { width: 1280, height: 800 };
// A control change reaches the GPU through store → Viewport's rAF loop, so
// every step lets a few frames encode before its errors are drained.
const SETTLE_FRAMES = 6;
// watchHistogramSaga throttles the histogram READBACK to every 20 steps
// (HISTOGRAM_INTERVAL_STEPS) — the dispatch itself runs every step (encodeStep.ts)
// and so is already covered by every other settle above, but the readbackHistogram
// mapAsync round trip needs a longer settle to guarantee it fires at least once.
const HISTOGRAM_SETTLE_FRAMES = 21;
const BOOT_TIMEOUT_MS = 60_000;
// A multiple of HISTOGRAM_INTERVAL_STEPS (watchHistogramSaga), so a histogram
// readback fires at exactly the step 'sim:energy-smoke' stops on.
const ENERGY_SMOKE_STEPS = 100;
// Band derivation: the tiny synthetic catalog has no fork reference, so center and
// spread come from measurement. Width comes from the spread across SEEDS, not reruns
// of one seed: any change that reorders agents (the agent sort) hands each its RNG
// stream by row index, a new realization with the same statistics. 2026-12-10, on
// c9eea8402 plus the fixed step count, exact grid adds, seeds 1-5 (simSlice's default
// seed edited by hand), each a fresh reset -> exactly 100 steps: 6.175951, 6.174000,
// 6.172151, 6.179511, 6.176292. Center = seed 1 (the probe's seed); width = 6x the max
// |value - center| (0.003800, seed 3) = 0.0228, rounded up to 0.023. Sampled at a fixed
// step count, so sim speed no longer moves it; doubling the trace deposit is a 0.69 shift.
const ENERGY_SMOKE_CENTER = 6.17595;
const ENERGY_SMOKE_HALF_WIDTH = 0.023;

/** One `uncapturederror` / device-loss entry, tagged with the step that provoked it. */
type GpuErrorEntry = { kind: string; message: string; step: string };

/** What the page-side probe collects; drained after every step. */
type PageProbe = {
  errors: { kind: string; message: string }[];
  adapters: {
    vendor: string;
    architecture: string;
    device: string;
    description: string;
    isFallbackAdapter: boolean;
  }[];
};

type ExerciseStep = { name: string; run: (page: Page) => Promise<void> };

type ProbeOptions = {
  /** Escape hatch only. Empty = self-host, which is the point (see startDevServer). */
  url: string;
  headed: boolean;
};

function parseArgs(argv: readonly string[]): ProbeOptions {
  const options: ProbeOptions = { url: '', headed: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--headed') {
      options.headed = true;
    } else if (arg === '--url') {
      const value = argv[++i];
      if (value === undefined) throw new Error('--url requires a value');
      options.url = value.replace(/\/$/, '');
    } else {
      throw new Error(`unknown flag '${arg}' (known: --url, --headed)`);
    }
  }
  return options;
}

function findFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const socket = createNetServer();
    socket.on('error', reject);
    socket.listen(0, '127.0.0.1', () => {
      const address = socket.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      socket.close(() => resolvePort(port));
    });
  });
}

/**
 * Start the tool's OWN Vite server on an ephemeral port.
 *
 * Pointing at an already-running server is the documented worktree trap
 * (tools/perf/README.md): the branch you measure is whichever branch that
 * server was started from, and nothing says so. Self-hosting makes the probe
 * structurally incapable of testing someone else's checkout — and never
 * risks colliding with a dev server already parked on 5500.
 */
async function startDevServer(): Promise<{ server: ViteDevServer; url: string }> {
  const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url));
  const server = await createServer({
    configFile,
    logLevel: 'warn',
    // An OS-assigned port, asked for out-of-band: Vite reads `port: 0` as
    // "unset" and silently serves on its configured 5500 default instead —
    // the one port this probe must never end up on (see the tool's own
    // dev server, which may already be running there).
    server: { port: await findFreePort(), strictPort: false },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error('vite dev server started but resolved no local URL');
  return { server, url: url.replace(/\/$/, '') };
}

/**
 * Launch pattern mirrored from measurePerf/recordTour: the 'chromium' channel
 * first (full build, WebGPU with no flags), falling back to the headless shell
 * with the WebGPU flags only if the channel is not installed. The default
 * headless shell exposes navigator.gpu but yields NO adapter, so a probe that
 * silently landed there would pass by never rendering anything.
 */
async function launchChromium(headed: boolean): Promise<Browser> {
  try {
    return await chromium.launch({ channel: 'chromium', headless: !headed });
  } catch (err) {
    console.warn(
      `chromium channel launch failed (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`,
    );
    console.warn(
      "falling back to the headless shell with '--enable-unsafe-webgpu --use-angle=metal'; " +
        "prefer 'npx playwright install chromium' for the proven full-build path",
    );
    return chromium.launch({
      headless: !headed,
      args: ['--enable-unsafe-webgpu', '--use-angle=metal'],
    });
  }
}

/**
 * The load-bearing hook, installed before a single page script runs: the page
 * bundle acquires its device via `watchSceneSaga`'s `initGpu` call (task R5
 * moved that call out of `createMcpmHarness`), so patching `GPUAdapter.prototype`
 * is the only way to reach it regardless of which module calls it.
 * `uncapturederror` is WHERE WebGPU validation failures surface —
 * un-listened-to they are a console line nobody reads.
 *
 * A `device.lost` with reason 'destroyed' fires for the old, abandoned device
 * on a rebuild (`watchSceneSaga` requests a fresh one via `initGpu` each time)
 * and is deliberately dropped; any other reason is a crash.
 */
async function installGpuProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const probe = { errors: [], adapters: [] } as PageProbe;
    (globalThis as unknown as { __gpuProbe: PageProbe }).__gpuProbe = probe;
    if (typeof navigator === 'undefined' || navigator.gpu === undefined) return;

    const gpu = navigator.gpu;
    const requestAdapter = gpu.requestAdapter.bind(gpu);
    gpu.requestAdapter = async (options?: GPURequestAdapterOptions) => {
      const adapter = await requestAdapter(options);
      if (adapter) {
        const info = adapter.info ?? ({} as GPUAdapterInfo);
        probe.adapters.push({
          vendor: info.vendor ?? '',
          architecture: info.architecture ?? '',
          device: info.device ?? '',
          description: info.description ?? '',
          isFallbackAdapter:
            (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter === true,
        });
      }
      return adapter;
    };

    const requestDevice = GPUAdapter.prototype.requestDevice;
    // Anonymous on purpose: a NAMED function inside browser-bound code compiles
    // (under tsx/esbuild `keepNames`) to a call to a `__name` helper that exists
    // only in the Node bundle, so the page dies with `ReferenceError: __name is
    // not defined`.
    GPUAdapter.prototype.requestDevice = async function (
      this: GPUAdapter,
      descriptor?: GPUDeviceDescriptor,
    ): Promise<GPUDevice> {
      const device = await requestDevice.call(this, descriptor);
      device.addEventListener('uncapturederror', (event) => {
        const error = (event as GPUUncapturedErrorEvent).error;
        const kind =
          error instanceof GPUValidationError
            ? 'validation'
            : error instanceof GPUOutOfMemoryError
              ? 'out-of-memory'
              : error instanceof GPUInternalError
                ? 'internal'
                : 'unknown';
        probe.errors.push({ kind, message: error.message });
      });
      void device.lost.then((info) => {
        if (info.reason === 'destroyed') return;
        probe.errors.push({ kind: 'device-lost', message: `${info.reason}: ${info.message}` });
      });
      return device;
    };
  });
}

/** Take everything the page-side probe has collected so far, tagged with `step`. */
async function drainGpuErrors(page: Page, step: string): Promise<GpuErrorEntry[]> {
  const drained = await page.evaluate(() => {
    const probe = (globalThis as unknown as { __gpuProbe?: PageProbe }).__gpuProbe;
    if (!probe) return [];
    return probe.errors.splice(0, probe.errors.length);
  });
  return drained.map((entry) => ({ ...entry, step }));
}

/**
 * Let `count` animation frames encode and present — one round-trip per frame
 * rather than a page-side loop, because a self-referencing `tick` would need a
 * name and names don't survive the trip into the page (see installGpuProbe).
 */
async function settleFrames(page: Page, count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) {
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
  }
}

/**
 * Set the renderer and the galaxy overlay to an exact configuration — the Rendering
 * section's header dropdown and the Galaxies pill. `check`/`uncheck` and not `click`,
 * so a step states the state it wants rather than a delta off the previous one.
 */
async function setView(page: Page, renderer: RendererId, galaxies: boolean): Promise<void> {
  await page.getByRole('combobox', { name: 'Renderer', exact: true }).selectOption(renderer);
  const pill = page.getByRole('checkbox', { name: 'Toggle Galaxies', exact: true });
  if (galaxies) await pill.check();
  else await pill.uncheck();
}

/** Unfold a PanelSection by its title; a no-op when it is already open, where a
 * bare click would fold it and unmount the controls the step is about to drive. */
async function openSection(page: Page, title: string): Promise<void> {
  const fold = page.getByRole('button', { name: title, exact: true });
  if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
}

/** Drive a `role="slider"` pill by keyboard — Slider.tsx has no native input to set
 * (galaxy-renderer/probeGpuErrors.ts's own helper of the same name). */
async function pressSlider(page: Page, label: string, keys: readonly string[]): Promise<void> {
  const slider = page.getByRole('slider', { name: label, exact: true });
  for (const key of keys) await slider.press(key);
}

/**
 * The exercise: boot, drive the run/reset/clear-trace commands that rebuild
 * bind groups or clear buffers outside the steady state, then each renderer with
 * and without the galaxy overlay — every distinct pass set (see `setView`).
 * Order matters once: `resize` runs last and draws both the path tracer and the
 * splat at a new size, so it covers their screen-sized accumulation buffers as
 * well as the graph's own target.
 */
function buildSteps(url: string): readonly ExerciseStep[] {
  return [
    {
      name: 'boot',
      run: async (page) => {
        // `?probe` is what makes `watchCatalogSaga` load `syntheticCatalog()`
        // instead of the network catalogs, and defaultAppState.ts seed a 100k-agent,
        // <=128-long-axis grid — see their own docs. `__mcpmProbeReady` is set
        // once the harness + render graph exist and the rAF loop has started.
        await page.goto(`${url}/?probe`, { waitUntil: 'load', timeout: BOOT_TIMEOUT_MS });
        await page.waitForFunction(
          () => (globalThis as unknown as { __mcpmProbeReady?: boolean }).__mcpmProbeReady === true,
          undefined,
          { timeout: BOOT_TIMEOUT_MS },
        );
      },
    },
    {
      // Exercises propagate → decay → raymarch running for real, several
      // steps in a row (sim.running defaults true) — the steady state every
      // later step below returns to.
      name: 'run:raymarch',
      run: async (page) => settleFrames(page, SETTLE_FRAMES),
    },
    {
      // pause stops `harness.step()`; the view still draws on a store write or a
      // settle deadline (frameNeedsRender), so the stepping guard's paused branch
      // and the draw path both run here.
      name: 'toggle:pause',
      run: async (page) => {
        await page.getByRole('checkbox', { name: 'running', exact: true }).uncheck();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      name: 'toggle:resume',
      run: async (page) => {
        await page.getByRole('checkbox', { name: 'running', exact: true }).check();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The histogram compute pass (uniform write, clearBuffer, dispatch, all
      // three bind groups) already runs every step above; this step is the one that
      // forces its READBACK — jittered sampling toggled on then off (exercising
      // histogram.wesl's cfg.sampleRandomly branch both ways) with a long enough
      // settle to cross HISTOGRAM_INTERVAL_STEPS at least twice, so readbackHistogram's
      // mapAsync round trip and the HistogramPlot draw path both run for real.
      name: 'histogram:readback',
      run: async (page) => {
        const jitter = page.getByRole('checkbox', { name: 'jittered sampling', exact: true });
        await jitter.check();
        await settleFrames(page, HISTOGRAM_SETTLE_FRAMES);
        await jitter.uncheck();
        await settleFrames(page, HISTOGRAM_SETTLE_FRAMES);
      },
    },
    {
      // Re-seeds agents and clears depositA/depositB/trace — a distinct
      // buffer-clear path `run:raymarch` above never touches.
      name: 'command:reset',
      run: async (page) => {
        await page.getByRole('button', { name: 'reset', exact: true }).click();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The energy smoke test — asserts the sim's actual output
      // MAGNITUDE, not just that it ran error-free (every other step here only
      // checks for GPU/console errors). Runs before anything in the queue touches the
      // grid box, so box/catalog are still the `?probe` boot defaults, and resets the
      // sim itself so agents/trace/stepCount start from `sim.seed` every run. The
      // order in which the GPU applies the exact f16 grid adds (gridWords.wesl) still
      // makes the result NONdeterministic run-to-run, which is exactly why this can
      // only ever be a band assertion; see the constants' own derivation comment.
      name: 'sim:energy-smoke',
      run: async (page) => {
        // Viewport's `?probe` step budget: 0 holds the loop still across the reset,
        // then exactly ENERGY_SMOKE_STEPS run, however many land per frame.
        const setStepLimit = (limit: number | undefined) =>
          page.evaluate((value) => {
            (globalThis as unknown as { __mcpmProbeStepLimit?: number }).__mcpmProbeStepLimit =
              value;
          }, limit);
        const readEnergy = (): Promise<ProbeEnergy | undefined> =>
          page.evaluate(() =>
            (
              globalThis as unknown as { __mcpmProbeEnergy?: () => ProbeEnergy }
            ).__mcpmProbeEnergy?.(),
          );
        await setStepLimit(0);
        let mean: number | undefined;
        try {
          await page.getByRole('button', { name: 'reset', exact: true }).click();
          await page.waitForFunction(
            () =>
              (
                globalThis as unknown as { __mcpmProbeEnergy?: () => ProbeEnergy }
              ).__mcpmProbeEnergy?.().stepCount === 0,
            undefined,
            { timeout: BOOT_TIMEOUT_MS },
          );
          await setStepLimit(ENERGY_SMOKE_STEPS);
          // The histogram readback at the last step has to land too, not just the step.
          await page.waitForFunction(
            (steps) => {
              const energy = (
                globalThis as unknown as { __mcpmProbeEnergy?: () => ProbeEnergy }
              ).__mcpmProbeEnergy?.();
              return energy?.stepCount === steps && energy.sampleStep === steps;
            },
            ENERGY_SMOKE_STEPS,
            { timeout: BOOT_TIMEOUT_MS },
          );
          mean = (await readEnergy())?.meanLogTraceAtPoints;
        } finally {
          await setStepLimit(undefined);
        }
        if (mean === undefined || Number.isNaN(mean)) {
          throw new Error(
            `sim:energy-smoke: meanLogTraceAtPoints unavailable (probe hook returned ${mean})`,
          );
        }
        console.error(`    meanLogTraceAtPoints=${mean}`);
        if (Math.abs(mean - ENERGY_SMOKE_CENTER) > ENERGY_SMOKE_HALF_WIDTH) {
          throw new Error(
            `sim:energy-smoke: meanLogTraceAtPoints ${mean} outside band ` +
              `${ENERGY_SMOKE_CENTER} ± ${ENERGY_SMOKE_HALF_WIDTH} — possible energy-scale regression`,
          );
        }
      },
    },
    {
      // Clears ONLY the trace grid — agents and deposit survive, unlike reset.
      name: 'command:clear-trace',
      run: async (page) => {
        await page.getByRole('button', { name: 'clear trace', exact: true }).click();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Frozen deposit (deposit value is 0 at boot): the warm-up's deposit-only
      // iterations, then frozen steps, then a normal step flipping back off the field.
      // The settle before the wait lets watchDepositWarmupSaga start the warm-up.
      name: 'toggle:freeze-deposit',
      run: async (page) => {
        const freeze = page.getByRole('checkbox', { name: 'freeze deposit', exact: true });
        await freeze.check();
        await settleFrames(page, SETTLE_FRAMES);
        await page
          .getByRole('progressbar', { name: 'Deposit warm-up' })
          .waitFor({ state: 'hidden', timeout: BOOT_TIMEOUT_MS });
        await settleFrames(page, SETTLE_FRAMES);
        await freeze.uncheck();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The full save→load round trip through the real DOM — exportParams'
      // download, fed straight back into the hidden file input importParams
      // reads. The GPU-relevant half is what installImportedBox provokes: it's
      // one of watchSceneSaga's structural triggers, so this is the only step
      // that exercises a harness rebuild triggered by a grid-box change with
      // none of voxel size / manual bounds moving.
      name: 'params:save-load',
      run: async (page) => {
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'save params', exact: true }).click(),
        ]);
        const path = await download.path();
        if (!path) throw new Error('params:save-load: download produced no local path');
        await page.getByLabel('load params file').setInputFiles(path);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Rotate-ring drag. Rotation has no SliderRow readout the way the translate
      // arrow has, so the self-check reads the ACTUAL applied rotation via a real
      // save-params round trip (the same download+parse 'gizmo:rotated-box' below
      // uses), before vs after the drag: a step that can silently degrade to an
      // inert orbit-drag must FAIL, not just run. Placement matters: runs right after 'params:save-load'
      // and BEFORE 'gizmo:rotated-box' mutates the box's rotation, and 'command:reset'
      // (two steps earlier) guarantees the camera is exactly defaultViewSlice.camera —
      // so this is the one point in the queue where the box is still perfectly at its
      // untouched boot state (identity rotation, center [0,0,0]) under a known camera,
      // same precondition 'gizmo:hover-drag' below relies on for its own arrow aim.
      // Target: a point at 45° around the z-axis ring's own circle (axisDir [0,0,1]),
      // precomputed off cameraBasis/gizmoArrowLengthMpc/gizmoHandleGeometry's own
      // formulas against the boot box + camera at this probe's 1280x800 viewport,
      // verified during development by round-tripping the pixel back through
      // screenToRay + pickGizmoHandle (hits {kind:'rotate',axis:2} exactly). The three
      // intermediate moves walk on around the same circle to 75°, a 30° drag.
      name: 'gizmo:rotate-drag',
      run: async (page) => {
        async function currentRotation(): Promise<number[]> {
          const [download] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('button', { name: 'save params', exact: true }).click(),
          ]);
          const path = await download.path();
          if (!path) throw new Error('gizmo:rotate-drag: download produced no local path');
          const preset = JSON.parse(await readFile(path, 'utf8')) as {
            gridBox: { rotation: number[] };
          };
          return preset.gridBox.rotation;
        }

        const before = await currentRotation();

        await page.mouse.move(568, 302);
        await settleFrames(page, 1);
        await page.mouse.down();
        await settleFrames(page, 2);
        await page.mouse.move(558, 316);
        await page.mouse.move(551, 332);
        await page.mouse.move(546, 349);
        await settleFrames(page, SETTLE_FRAMES);
        await page.mouse.up();
        await settleFrames(page, SETTLE_FRAMES);

        const after = await currentRotation();
        if (JSON.stringify(after) === JSON.stringify(before)) {
          throw new Error(
            'gizmo rotate-drag did not change rotation — aim coordinates likely stale',
          );
        }
      },
    },
    {
      // The only automated check that boxLines.wesl's oriented cornerPos
      // reconstruction (center + halfExtents·basis) is correct. This drives the
      // same real preset-load path 'params:save-load' above exercises, but mutates
      // the downloaded preset's gridBox.rotation to a non-identity quaternion before
      // feeding it back through the file input. installImportedBox (gridSlice.ts)
      // then makes deriveGridBox return that box VERBATIM, rotation included.
      // The wireframe has no off switch, so no voxel-size/manual-bounds nudge is
      // needed to make this rotated box actually render.
      name: 'gizmo:rotated-box',
      run: async (page) => {
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'save params', exact: true }).click(),
        ]);
        const path = await download.path();
        if (!path) throw new Error('gizmo:rotated-box: download produced no local path');
        const preset = JSON.parse(await readFile(path, 'utf8')) as {
          gridBox: { rotation: number[] };
        };
        // +90° about Y: [0, sin(45°), 0, cos(45°)] — the same worked case
        // boxBasisVectors.test.ts / cameraBasis.test.ts hand-compute.
        preset.gridBox.rotation = [0, Math.SQRT1_2, 0, Math.SQRT1_2];
        const rotatedPath = `${path}.rotated.json`;
        await writeFile(rotatedPath, JSON.stringify(preset));
        await page.getByLabel('load params file').setInputFiles(rotatedPath);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // drawBoxPreview only runs while `now < boxPreviewUntil`, armed by a change to any
      // of gridShapeKeyFor's five fields (Viewport.tsx) — no other step here ever touches
      // one, so this is the only render layer none of the other gates exercise. The
      // "Selection" PanelSection starts folded (its body unmounted), so this step opens
      // it and leaves it open for 'gizmo:hover-drag' below (same slider group).
      // SelectionControls's "voxel size" SliderRow is deriveGridBox's one resolution lever,
      // regardless of how the box's center/size got set. Its accessible name is distinct
      // from the raymarch preview's own "divisor" slider (see raymarch:divisor below) — a
      // role="slider" with a different name, so no probe selector or screen-reader name
      // collides. 'End' jumps the slider to its max, away from the probe boot's 3.125 Mpc
      // (PROBE_VOXEL_SIZE_MPC, defaultAppState.ts) — read before/after, since a step that
      // can silently degrade to a no-op drive must FAIL, not just run. BOX_PREVIEW_MS is
      // 200ms; SETTLE_FRAMES worth of frames comfortably outlasts it.
      name: 'grid:box-preview',
      run: async (page) => {
        await openSection(page, 'Selection');
        const voxelSize = page.getByRole('slider', { name: 'voxel size', exact: true });
        const before = await voxelSize.getAttribute('aria-valuenow');
        await pressSlider(page, 'voxel size', ['End']);
        const after = await voxelSize.getAttribute('aria-valuenow');
        if (after === before) {
          throw new Error('grid:box-preview voxel-size slider did not move — aim stale');
        }
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Drives the REAL pointer path — hover sets hoverHandle, drag sets
      // activeHandle (Viewport.tsx's gizmoDragging), both non-null together once the
      // drag starts, so drawBoxPreview's glyph shader runs the highlight branch for
      // both uniforms under error capture. Target: the +Y translate arrow tip,
      // precomputed off cameraBasis/screenToRay's own formulas against the boot box
      // (defaultGridSlice's 200 Mpc origin-centred cube — PROBE_VOXEL_SIZE_MPC only
      // coarsens resolution, sizeMpc stays exactly 200) and camera (defaultViewSlice:
      // yaw 0.6, pitch 0.35, distance 600) at this probe's 1280x800 viewport —
      // isolated on-screen from every other handle by 60+ px. gizmoDragging !== null
      // keeps the wireframe visible for the whole drag, independent of the 200ms
      // box-preview timer that `grid:box-preview` above relies on instead.
      name: 'gizmo:hover-drag',
      run: async (page) => {
        const handleX = 640;
        const handleY = 306;
        // Self-check: the aim above is a hardcoded pixel pair
        // that would silently degrade to an inert orbit-drag if the boot box,
        // camera, viewport, or gizmoArrowLengthMpc's constant ever drift. The +Y translate
        // handle writes grid.manualCenterMpc[1], surfaced live by the already-open
        // SelectionControls's "center y" SliderRow (role="slider", aria-valuenow) —
        // reading it before/after is how the aim was empirically verified during
        // development (0 -> 4.920103375067377); asserting it here keeps that proof
        // running instead of relying on the drag being silently correct forever.
        const centerY = page.getByRole('slider', { name: 'center y', exact: true });
        const before = await centerY.getAttribute('aria-valuenow');
        await page.mouse.move(handleX, handleY);
        await settleFrames(page, 1);
        await page.mouse.down();
        await settleFrames(page, 2);
        await page.mouse.move(handleX, handleY - 4);
        await page.mouse.move(handleX, handleY - 8);
        await settleFrames(page, SETTLE_FRAMES);
        await page.mouse.up();
        await settleFrames(page, SETTLE_FRAMES);
        const after = await centerY.getAttribute('aria-valuenow');
        if (after === before) {
          throw new Error('gizmo drag did not move the box — aim coordinates likely stale');
        }
      },
    },
    {
      // The raymarch's own composite (an in-fragment choice, unrelated to the pass-level
      // blend). It defaults ON, so only turning it off reaches the fork-parity 'over'
      // branch of the march loop at all. Rendering starts folded; opened here, it stays
      // open for every step after this one, showing the chosen renderer's rows.
      name: 'toggle:additive',
      run: async (page) => {
        await openSection(page, 'Rendering');
        const additive = page.getByRole('checkbox', { name: 'additive blend', exact: true });
        await additive.uncheck();
        await settleFrames(page, SETTLE_FRAMES);
        await additive.check();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Packs the live trace through the REAL packLogTraceVoxels and marches
      // it via a second TracePass — exercises pipeline code (pack, upload, a
      // second f16/f32-specialized shader compile) that no other step reaches.
      // sim.running stays true here, so by the time the async pack lands the
      // preview is already stale; watchPreviewPackedSaga drops back to the live
      // trace and un-checks this itself — often within the same settle below, so
      // a plain `.click()` (fire the rising edge, don't assert the resulting
      // checked state) is used instead of `.check()`, which retries against a
      // checkbox this step EXPECTS to have already reverted by the time it looks.
      // The settle is what proves the round trip raises no GPU errors, not a
      // picture — or a checkbox state — the probe judges.
      name: 'raymarch:preview-packed',
      run: async (page) => {
        await page.getByRole('checkbox', { name: 'preview packed export', exact: true }).click();
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // divisor > 1 opens RenderGraph's offscreen path — reduced-target allocation, the
      // clear pass, and the bilinear upsample blit. The shipped default is 3 (main-app
      // volume-row parity), so every step above already exercises that offscreen path
      // from boot; this step covers the OTHER extreme. 'End' jumps the slider to its max
      // (8); 'Home' drops it to 1, exercising the straight-into-accum path for the first
      // time.
      name: 'raymarch:divisor',
      run: async (page) => {
        await pressSlider(page, 'divisor', ['End']);
        await settleFrames(page, SETTLE_FRAMES);
        await pressSlider(page, 'divisor', ['Home']);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The splat with the galaxy dots over it.
      name: 'renderer:agents',
      run: async (page) => {
        await setView(page, 'agents', true);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The splat alone over the graph's clear — the only frame that proves it
      // renders with nothing else drawn.
      name: 'renderer:agents-only',
      run: async (page) => {
        await setView(page, 'agents', false);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // The raymarch alone, then back with the overlay: the transition out of the
      // splat is a distinct bind-group/draw-call sequence from settling there at boot.
      name: 'renderer:raymarch-only',
      run: async (page) => {
        await setView(page, 'raymarch', false);
        await settleFrames(page, SETTLE_FRAMES);
        await setView(page, 'raymarch', true);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Track V's path tracer: never the default, so this is the only step that ever
      // compiles/dispatches its pass — the compute-heavy renderer this probe is most
      // likely to be the first to notice broke. Kept for the resize step below too.
      // NOTE: grid element (f16 vs f32) is chosen from `device.features.has('shader-f16')`
      // in createMcpmHarness, not a UI lever — this probe's headless Chromium always
      // resolves one of the two, and there is no existing step that flips it, so the
      // f16 kernel variant (task-V2A-report.md's open concern) is exercised only when
      // the probe's own GPU adapter happens to support shader-f16.
      name: 'renderer:path-tracer',
      run: async (page) => {
        await setView(page, 'pathTracer', true);
        await settleFrames(page, SETTLE_FRAMES);
        // Opens the divisor>1 offscreen resolve+upsample leg (VolpathPass's
        // ensureReducedTex). Rendering is already open and now shows the path tracer's
        // rows; its slider keeps its own name, distinct from the raymarch's 'divisor'.
        const divisor = page.getByRole('slider', { name: 'path tracer divisor', exact: true });
        const before = await divisor.getAttribute('aria-valuenow');
        await pressSlider(page, 'path tracer divisor', ['End']);
        const after = await divisor.getAttribute('aria-valuenow');
        if (after === before) {
          throw new Error('renderer:path-tracer divisor slider did not move — aim stale');
        }
        await settleFrames(page, SETTLE_FRAMES);
        await pressSlider(page, 'path tracer divisor', ['Home']);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
    {
      // Canvas resize rebuilds the accum target and the blit's `layout:'auto'` bind
      // group. The path tracer draws at the new size first, then the splat — whose
      // screen-sized accumulation buffer a stale size would index straight past the
      // end of — draws there and through the resize back.
      name: 'resize',
      run: async (page) => {
        await page.setViewportSize({ width: 900, height: 620 });
        await settleFrames(page, SETTLE_FRAMES);
        await setView(page, 'agents', true);
        await settleFrames(page, SETTLE_FRAMES);
        await page.setViewportSize(VIEWPORT);
        await settleFrames(page, SETTLE_FRAMES);
      },
    },
  ];
}

/** The location matters: a bare "Failed to load resource" names nothing on its own. */
function formatConsole(message: ConsoleMessage): string {
  const { url } = message.location();
  return `[${message.type()}] ${message.text()}${url ? ` (${url})` : ''}`;
}

/**
 * Collapse repeats and cap the tail. One broken buffer fires the same
 * validation error on every frame that touches it, AND Chrome echoes each to
 * the console — an unfolded report buries the one distinct fact under
 * dozens of copies of itself.
 */
function summarize(entries: readonly string[], cap: number): string[] {
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry, (counts.get(entry) ?? 0) + 1);
  const lines = [...counts].map(([entry, n]) => (n > 1 ? `${entry}\n    (x${n})` : entry));
  return lines.length <= cap ? lines : [...lines.slice(0, cap), `… and ${lines.length - cap} more`];
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  let server: ViteDevServer | null = null;
  let url = options.url;
  if (url === '') {
    const started = await startDevServer();
    server = started.server;
    url = started.url;
  }

  const browser = await launchChromium(options.headed);
  const gpuErrors: GpuErrorEntry[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];
  const failedSteps: string[] = [];
  // Fatal, not cosmetic: the adapter record and the error record come from the
  // SAME init script, so a missing adapter line is how a silently uninstalled
  // hook announces itself instead of reporting a serene zero errors.
  let noAdapter = true;
  let adapterLine = 'NONE RECORDED — the probe hook never saw requestAdapter resolve';

  try {
    // acceptDownloads: the params:save-load step below needs a real on-disk
    // path for the save-params download so it can feed it straight back into
    // the load-params file input.
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
      acceptDownloads: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    await installGpuProbe(page);
    // index.html declares no favicon, so Chromium asks for one and logs a
    // 404. Answered here rather than filtered out of the report: an
    // allowlist of "errors that don't count" is how a probe learns to lie.
    await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204, body: '' }));

    // Shader compile failures reach the console, not uncapturederror — the
    // repo routes every module through createShaderModuleWithDevLog, which
    // logs them in dev. Console capture is what catches a broken shader link.
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(formatConsole(message));
      else if (message.type() === 'warning') consoleWarnings.push(formatConsole(message));
    });

    for (const step of buildSteps(url)) {
      let ran = true;
      try {
        await step.run(page);
      } catch (err) {
        // A step that can no longer find its control is itself a finding: the
        // probe would otherwise keep passing while exercising less and less.
        ran = false;
        failedSteps.push(`${step.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
      gpuErrors.push(...(await drainGpuErrors(page, step.name)));
      // Progress → stderr, so `> report.txt` keeps the verdict on its own.
      console.error(`  ${ran ? '✓' : '✗'} ${step.name}`);
    }

    const adapters = await page.evaluate(
      () => (globalThis as unknown as { __gpuProbe?: PageProbe }).__gpuProbe?.adapters ?? [],
    );
    const adapter = adapters[0];
    if (adapter) {
      noAdapter = false;
      adapterLine =
        `vendor=${adapter.vendor || '?'} architecture=${adapter.architecture || '?'} ` +
        `device=${adapter.device || '-'} description=${adapter.description || '-'} ` +
        `fallback=${adapter.isFallbackAdapter}`;
    }
    await context.close();
  } finally {
    await browser.close();
    await server?.close();
  }

  console.log('\nmcpm-workbench GPU error probe');
  console.log(`  url:     ${url}/?probe`);
  console.log(`  adapter: ${adapterLine}`);

  const fatal =
    noAdapter ||
    gpuErrors.length + pageErrors.length + consoleErrors.length + failedSteps.length > 0;
  for (const [heading, entries] of [
    ['GPU errors', gpuErrors.map((e) => `[${e.kind}] during '${e.step}': ${e.message}`)],
    ['page errors', pageErrors],
    ['console errors', consoleErrors],
    ['unrunnable steps', failedSteps],
    // Warnings are reported but never fail the run: they are the page's own
    // dev noise, and gating on them would make the probe cry wolf.
    ['console warnings (not fatal)', consoleWarnings],
  ] as const) {
    if (entries.length === 0) continue;
    console.log(`\n${heading} (${entries.length}):`);
    for (const line of summarize(entries, 12)) console.log(`  - ${line}`);
  }

  console.log(
    fatal
      ? `\nFAIL — ${gpuErrors.length} GPU, ${pageErrors.length} page, ${consoleErrors.length} console error(s), ` +
          `${failedSteps.length} unrunnable step(s)${noAdapter ? ', NO ADAPTER' : ''}`
      : `\nPASS — no GPU, page or console errors (${consoleWarnings.length} warning(s))`,
  );
  if (fatal) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
