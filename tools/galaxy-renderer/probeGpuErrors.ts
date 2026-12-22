/**
 * probeGpuErrors — headless WebGPU *error* probe for the galaxy-renderer tool.
 *   npx tsx tools/galaxy-renderer/probeGpuErrors.ts   # or: npm run galaxy-renderer:probe
 * No test in the repo can reach this tool's engine, so nothing but a human
 * eyeballing the canvas catches a bind group built against a destroyed
 * texture or a shader that stops linking — this drives the real UI in real
 * Chromium and reports what the GPU complained about. Errors only, plus one
 * numeric exception: `readback:ringMeans`, diffing a real GPU compute output
 * against its CPU reference (no headless WebGPU runtime exists in this repo).
 */

import {
  chromium,
  type Browser,
  type Locator,
  type Page,
  type ConsoleMessage,
} from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { createServer as createNetServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { GalaxyEngineHandle } from './@types/engine/GalaxyEngineHandle';
import type { GalaxyIsmMap } from '../../src/@types/galaxy/GalaxyIsmMap';
import type { GalaxyDescription } from '../../src/@types/galaxy/GalaxyDescription';
import type { GalaxyFieldArmRecord } from '../../src/@types/galaxy/GalaxyFieldArmRecord';
import type { GalaxyFieldTuning } from '../../src/layers/milkyWay/field/mixture/@types/GalaxyFieldTuning';
import { ismMapRingMeans } from '../../src/utils/galaxy/ismMapRingMeans';
import { buildIsmMapDustCdf } from '../../src/utils/galaxy/buildIsmMapDustCdf';
import { ismMapRingIndexForRadius } from '../../src/utils/galaxy/ismMapRingIndexForRadius';
import { arrayMean } from '../../src/utils/math/arrayMean';
import { armRidgeAngle } from '../../src/layers/milkyWay/field/arms/utils/armRidgeAngle';
import { describeGalaxy } from '../../src/services/engine/galaxyGenerator/shared/describeGalaxy';
import { MILKY_WAY_GALAXY_PARAMS } from '../../src/data/milkyWay/milkyWayGalaxyParams';
import { DEFAULT_GALAXY_DUST_PARAMS } from '../../src/layers/milkyWay/field/dust/data/defaultGalaxyDustParams';
import { DEFAULT_GALAXY_FIELD_TUNING } from '../../src/layers/milkyWay/field/mixture/utils/galaxyFieldMixture';
import { FIELD_CALIBRATION } from '../../src/layers/milkyWay/field/data/fieldCalibration';
import { buildArmSpurs } from '../../src/layers/milkyWay/field/arms/utils/buildArmSpurs';
import { deriveArmSpurCloudCount } from '../../src/layers/milkyWay/field/armClouds/utils/deriveArmSpurCloudCount';
import { deriveArmCloudCount } from '../../src/layers/milkyWay/field/armClouds/utils/deriveArmCloudCount';
import { discLightScaleLength } from '../../src/layers/milkyWay/field/mixture/utils/discLightScaleLength';
import { buildHiiShellsAndYoungWithSegments } from '../../src/layers/milkyWay/field/starFormation/utils/buildHiiShellsAndYoungWithSegments';
import { computePlaceDustBudget } from '../../src/layers/milkyWay/field/placement/utils/computePlaceDustBudget';
import { computeDigVeilBudget } from '../../src/layers/milkyWay/field/placement/utils/computeDigVeilBudget';
import { FIELD_COMPONENT_FLOATS } from '../../src/layers/milkyWay/field/header/utils/packFieldUniforms';
import { armColor } from '../../src/layers/milkyWay/field/arms/utils/armColor';
import { armFadeEnvelope } from '../../src/layers/milkyWay/field/arms/utils/armFadeEnvelope';
import { armExcessSurfaceShape } from '../../src/layers/milkyWay/field/arms/utils/armExcessSurfaceShape';
import { armCrossSigma } from '../../src/layers/milkyWay/field/arms/utils/armCrossSigma';
import { armRidgeFrameAt } from '../../src/layers/milkyWay/field/arms/utils/armRidgeFrameAt';
import { radialTilt } from '../../src/layers/milkyWay/field/armClouds/utils/radialTilt';
import { tiltReferenceRadius } from '../../src/layers/milkyWay/field/armClouds/utils/tiltReferenceRadius';

const VIEWPORT = { width: 1400, height: 900 };
// A control change reaches the GPU through store → engineBridge → the next rAF,
// so every step lets a few frames encode before its errors are drained.
const SETTLE_FRAMES = 6;
// Between two sliders of the same section, where the step's own settle at the
// end is the backstop — a section holds up to six of them.
const NUDGE_FRAMES = 2;
const BOOT_TIMEOUT_MS = 60_000;
// `readback:ringMeans`'s max-|CPU-GPU| budget for one ring's dust mean.
// Measured 1.19e-7 at boot's default preset (float32 tree-reduction sum
// order vs. the CPU's sequential one, over the SAME f16-decoded texels).
// 1e-3 leaves ~8000x headroom for a
// different preset's larger sums while still catching a genuinely wrong
// computation (e.g. a channel swap), not just reduction-order noise.
const RING_MEANS_TOLERANCE = 1e-3;

// `readback:armRidgeSample`'s max-|CPU-GPU| budget — armRidge.wesl's
// armRidgeAngle/armFadeEnvelope/armCrossSigma/armRidgeFrameAt/
// armExcessSurfaceShape/armColor vs. the arms/utils CPU output at
// the SAME literal fixture (armRidgeDebugSample.wesl's own consts, mirrored
// below). f32 vs. f64 trig/exp over small inputs, so this tolerance is
// generous next to RING_MEANS_TOLERANCE's summed-value budget.
const ARM_RIDGE_SAMPLE_TOLERANCE = 1e-4;

// `readback:ismMapDustCdfScan`'s max-|CPU-GPU| budget — ismMapDustCdfScan.wesl's
// dust-weight prefix sum vs. buildIsmMapDustCdf.ts's own CPU loop, over the
// SAME small (4x8) fixture map (createIsmMapDustCdfScanDebugSample.ts). The
// two sum in different orders (GPU: Hillis-Steele within a ring, sequential
// ring-to-ring; CPU: sequential throughout, in f64) — expect float noise,
// not agreement; this budget is a smaller-map analogue of
// RING_MEANS_TOLERANCE's summed-value one, not ARM_RIDGE_SAMPLE_TOLERANCE's
// per-invocation trig/exp one.
const ISM_MAP_DUST_CDF_SCAN_TOLERANCE = 1e-3;

// `readback:placeArmSpurCloud`'s own flux-parity budget — the GPU-placed
// records' own reconstructed flux (`componentFlux`, the vitest ledger's own
// formula) summed and compared against `spurFlux * Σ(fluxWeight_i)`
// independently recomputed here off each record's OWN (radius, det(invCov))
// — see that step's own doc for the derivation and its one known gap. Wider
// than ARM_RIDGE_SAMPLE_TOLERANCE: this chains sqrt/cbrt/exp through several
// derived quantities (spriteRadius recovered from a determinant), so f32
// rounding compounds more than a single function call's worth.
const ARM_SPUR_CLOUD_FLUX_TOLERANCE = 1e-2;

// `readback:placeArmCloud`'s own flux-parity budget — same derivation as
// ARM_SPUR_CLOUD_FLUX_TOLERANCE above, one extra chained division (the
// radial-tilt cancellation) over the same sqrt/cbrt/exp chain.
const ARM_CLOUD_FLUX_TOLERANCE = 1e-2;

// `readback:placeArmSpurCloud`/`readback:placeArmCloud`'s own consuming-
// multiply budget — `requestArmCloudRenderedFluxSum`/
// `requestArmSpurCloudRenderedFluxSum` draw ONLY the reservation's own
// instance range; the check takes the ratio of two such sums across an
// elongation-only tuning change, so every per-frame/per-record constant
// (color, exposure, gauge, fade) cancels and the predicted ratio is exactly 1
// by the mixture's own amplitude := flux/(TAU_ROOT3*sigmas) definition. Both
// sums are drawn at `cutFloor: 0` (`setCutFloor`): the adaptive cut moves
// with a component's shape, so it would be measured too. This tolerance then
// covers only the fixed SPLAT_CUT truncation and float noise.
const ARM_CLOUD_FIELD_INVARIANCE_TOLERANCE = 0.02;
// Wider than the arm-cloud budget above: the spur reservation is only 15
// particles at the boot preset (SPUR_CLOUD_MAX_COUNT's own "accent tier, not
// a second arm cloud" ceiling), so an elongation-driven change to
// `deriveArmSpurCloudCount` moves the population by roughly ONE particle —
// discrete quantization noise on the order of 1/15 ≈ 6.7%, not shrinking
// under a gentler elongation delta (tested 1.5x and 1.2x, both ~7-8%,
// confirming it's the population-size floor, not a smooth truncation
// effect). Arm cloud's own 1655-particle measurement hits 0.03% under the
// identical code path, the strongest evidence this is a small-N sampling
// artifact rather than a renorm defect.
const ARM_SPUR_CLOUD_FIELD_INVARIANCE_TOLERANCE = 0.1;

/**
 * CollapsibleSection UNMOUNTS its body when closed, so a section left folded
 * is a section this probe has never run. Its header button is the only
 * disclosure control in the panel, and `aria-expanded` is what marks it —
 * enumerating that instead of a list of titles is what keeps a section added
 * next month from being silently uncovered. A nested sub-section (composed
 * inside another CollapsibleSection's body, via the `nested` prop) uses this
 * SAME selector — discovery below is recursive and scoped per-section, not
 * a single flat page-wide list.
 */
const SECTION_HEADER = 'button[aria-expanded]';
/**
 * The root sweep's seed list only: `data-nested` (set by the `nested` prop)
 * excludes a nested header here, so a sub-section whose parent already
 * defaults open doesn't get queued twice — once as if it were top-level,
 * once (correctly) a moment later from its parent's own body scan.
 */
const TOP_LEVEL_SECTION_HEADER = 'button[aria-expanded]:not([data-nested])';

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

/** A step may DISCOVER further steps; they run next, each with its own error tag. */
type ExerciseStep = { name: string; run: (page: Page) => Promise<readonly ExerciseStep[] | void> };

/** One collapsible section the sweep found. `sliders` stays null if its step never got there. */
type SectionRow = { title: string; sliders: number | null };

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
 * structurally incapable of testing someone else's checkout.
 */
async function startDevServer(): Promise<{ server: ViteDevServer; url: string }> {
  const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url));
  const server = await createServer({
    configFile,
    logLevel: 'warn',
    // An OS-assigned port, asked for out-of-band: Vite reads `port: 0` as
    // "unset" and silently serves on its 5173 default instead — which is the
    // main app's port, the one address this probe must never end up on.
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
 * The load-bearing hook, installed before a single page script runs: the engine
 * creates its device internally, so patching `GPUAdapter.prototype` is the only
 * way to reach it. `uncapturederror` is WHERE WebGPU validation failures
 * surface — un-listened-to they are a console line nobody reads.
 *
 * A `device.lost` with reason 'destroyed' is the engine's own dispose and is
 * deliberately dropped; any other reason is a crash.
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
    // Anonymous on purpose, here and in every callback below: a NAMED function
    // inside browser-bound code compiles (under tsx/esbuild `keepNames`) to a
    // call to a `__name` helper that exists only in the Node bundle, so the
    // page dies with `ReferenceError: __name is not defined`.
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

/** Sets the adaptive cut's floor and waits for a frame to pack it: the rendered-flux probes draw through the live field header. */
async function setCutFloor(page: Page, cutFloor: number): Promise<void> {
  await page.evaluate((floor) => {
    const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle }).__probeEngine;
    bridge!.setRender({ cutFloor: floor });
  }, cutFloor);
  await settleFrames(page, SETTLE_FRAMES);
}

/** Drive a `role="slider"` pill by keyboard — Slider.tsx has no native input to set. */
async function pressSlider(page: Page, label: string, keys: readonly string[]): Promise<void> {
  const slider = page.getByRole('slider', { name: label, exact: true });
  for (const key of keys) await slider.press(key);
}

/**
 * Every section header inside `scope`. `scope.locator(selector)` is a
 * DESCENDANT query, so this alone is not a "one level" list — a `group`
 * section's body (ANALYTIC MODEL, LEGACY MODEL) hands back headers at every
 * depth beneath it, not just its own members, because a group member is
 * deliberately not `data-nested` (see CollapsibleSection.tsx). Pair with
 * `filterDirectHeaders` at every call site to trim that back to one level.
 * The chevron glyph is part of the button's raw text and is stripped here —
 * the one place titles are parsed, so every later comparison sees the same
 * plain string.
 */
async function readSectionHeaders(
  scope: Page | Locator,
  selector: string,
): Promise<{ header: Locator; title: string }[]> {
  const headers = await scope.locator(selector).all();
  return Promise.all(
    headers.map(async (header) => ({
      header,
      title: ((await header.textContent()) ?? '').replace(/[▾▸]/g, '').replace(/\s+/g, ' ').trim(),
    })),
  );
}

/**
 * Keep only the entries NOT contained inside another entry's own section —
 * i.e. one level, batch-relative. A grandchild present in the same batch
 * (an already-open nested section under an already-open group member, e.g.
 * FLUID under ISM under ANALYTIC MODEL) waits for its OWN parent's turn
 * instead: `exerciseSection` re-discovers it there once that parent has
 * expanded, which is also where its slider-nudge belongs.
 */
async function filterDirectHeaders(
  entries: readonly { header: Locator; title: string }[],
): Promise<{ header: Locator; title: string }[]> {
  const roots = await Promise.all(
    entries.map((entry) => entry.header.locator('xpath=../..').elementHandle()),
  );
  const headers = await Promise.all(entries.map((entry) => entry.header.elementHandle()));
  const isDirect = await Promise.all(
    entries.map(async (_, i) => {
      const header = headers[i];
      if (!header) return false;
      for (let j = 0; j < entries.length; j++) {
        const root = roots[j];
        if (j === i || !root) continue;
        if (await root.evaluate((r, h) => r.contains(h), header)) return false;
      }
      return true;
    }),
  );
  return entries.filter((_, i) => isDirect[i]);
}

/**
 * One step up and back down, so the sweep leaves the parameters where it found
 * them (to within the step grid). The direction flips at the maximum, where an
 * ArrowRight is a no-op and the pair would not cancel.
 */
async function nudgeSlider(page: Page, slider: Locator): Promise<void> {
  const value = Number(await slider.getAttribute('aria-valuenow'));
  const max = Number(await slider.getAttribute('aria-valuemax'));
  const up = !(value >= max);
  await slider.press(up ? 'ArrowRight' : 'ArrowLeft');
  await settleFrames(page, NUDGE_FRAMES);
  await slider.press(up ? 'ArrowLeft' : 'ArrowRight');
}

/**
 * Exercise one section: expand it, nudge its own sliders, then hand back a
 * step per DIRECT child section found inside — `main`'s queue runs those
 * right after this one (`queue.unshift`), so a section is fully expanded and
 * driven before the sweep moves on to its next sibling. The same recursion
 * covers every depth the panel has (ANALYTIC MODEL → ISM → DIG is
 * three), because the header is re-resolved by TITLE below rather than a
 * position captured up front — a `.nth(index)` locator re-queries the DOM
 * by ordinal at click time, and an earlier sibling's expansion inserting new
 * matching headers ahead of a later one's captured index is exactly the
 * "section header now reads X, not Y" failure a `group` section made common
 * (two levels of siblings can shift each other).
 *
 * `rows` is filled as the sweep goes and is what the coverage report at the
 * end is printed from.
 */
function exerciseSection(title: string, rows: SectionRow[]): ExerciseStep {
  return {
    name: `section:${title}`,
    run: async (page) => {
      const row: SectionRow = { title, sliders: null };
      rows.push(row);

      // Accessible name, not a captured locator: the chevron is aria-hidden,
      // so `title` (already stripped of it) is the whole name, and section
      // titles are unique panel-wide.
      // Zero matches is the one shape-change still worth failing loudly on —
      // a section that existed at discovery time and is truly gone now, not
      // one that merely moved.
      const header = page.getByRole('button', { name: title, exact: true });
      const matches = await header.count();
      if (matches === 0) {
        throw new Error(`section '${title}' vanished mid-sweep — the panel changed shape`);
      }
      if (matches > 1) {
        throw new Error(`section '${title}' is ambiguous — ${matches} headers share this title`);
      }

      if ((await header.getAttribute('aria-expanded')) !== 'true') {
        await header.click();
        await settleFrames(page, SETTLE_FRAMES);
      }

      // `.header`'s next sibling is `.body` (see CollapsibleSection.tsx) —
      // walked structurally rather than through a hashed CSS-module class
      // name, and only present once the click above has mounted it. (The
      // previous `header.locator('xpath=..')` stopped ONE level short, at
      // `.header` itself, which holds no sliders at all — this section's
      // own slider count was silently zero on every run.)
      const body = header.locator('xpath=../following-sibling::*[1]');

      const sliders = body.getByRole('slider');
      const count = await sliders.count();
      row.sliders = count;
      for (let i = 0; i < count; i++) await nudgeSlider(page, sliders.nth(i));

      // Only THIS section's own direct children (see filterDirectHeaders) —
      // a grandchild already visible here (an already-open nested section
      // under this already-open one) is filtered back out and picked up by
      // its OWN parent's step instead, one level at a time.
      const nested = await filterDirectHeaders(await readSectionHeaders(body, SECTION_HEADER));
      return nested.map((section) => exerciseSection(section.title, rows));
    },
  };
}

/**
 * Expand every collapsible section — and everything nested inside it — and
 * drive whatever sliders appear. Seeded from a page-wide, TOP-LEVEL-only
 * scan (`TOP_LEVEL_SECTION_HEADER`): a nested section is never discovered
 * from here, only from its own parent's body once that parent is open. A
 * `group` member (ANALYTIC MODEL's FIELD, HII REGIONS, …) also matches this
 * selector — `group` deliberately leaves it un-`data-nested` — so
 * `filterDirectHeaders` is what actually keeps this list top-level: it
 * excludes anything contained in another match's own section root.
 */
function sweepSections(rows: SectionRow[]): ExerciseStep {
  return {
    name: 'sections:discover',
    run: async (page) => {
      const found = await filterDirectHeaders(
        await readSectionHeaders(page, TOP_LEVEL_SECTION_HEADER),
      );
      return found.map((section) => exerciseSection(section.title, rows));
    },
  };
}

/**
 * The exact fixture armRidgeDebugSample.wesl's `fixtureGeom`/`fixtureArmA`/
 * `fixtureArmB`/`LOG_R` hard-code — hand-mirrored, not read back from the
 * shader (a WGSL const has no run-time path to this file). Every field the
 * probed functions read is real, INCLUDING the four warp fields and
 * `armFullRadius` (`armRidgeFrameAt`'s `warpHeight`/`warpSurfaceFrame`
 * calls and `armExcessSurfaceShape` read them); the rest of
 * `GalaxyDescription`/`GalaxyFieldTuning` is dead
 * weight this exercise never reaches, hence the cast rather than a full
 * literal.
 */
const ARM_RIDGE_FIXTURE_GEOMETRY = {
  waveAmount: 0.3,
  armStartRadius: 2.0,
  armInnerRampW: 1.5,
  armFullRadius: 6.0,
  diskScaleLen: 3.0,
  warpStrength: 0.4,
  warpTwist: 1.2,
  warpStartRadius: 8.0,
  outerRadius: 15.0,
} as unknown as GalaxyDescription;

const ARM_RIDGE_FIXTURE_TUNING = { arms: { widthScale: 1.2 } } as unknown as GalaxyFieldTuning;

const ARM_RIDGE_FIXTURE_ARM_A: GalaxyFieldArmRecord = {
  phase: 0.5,
  pitch: 0.3,
  weight: 0,
  fadeRadius: 9.0,
  spanStartLogR: 0,
  meanderAmp: 0.12,
  meanderFreq: 1.4,
  meanderPhase: 0.7,
  age: 0,
  clumpF1: 0,
  clumpP1: 0,
  clumpF2: 0,
  clumpP2: 0,
  waveF1: 2.1,
  waveP1: 0.4,
  waveF2: 3.7,
  waveP2: 1.1,
};

const ARM_RIDGE_FIXTURE_ARM_B: GalaxyFieldArmRecord = {
  ...ARM_RIDGE_FIXTURE_ARM_A,
  phase: -1.2,
  pitch: 0.42,
  fadeRadius: 11.5,
  meanderAmp: 0.2,
  meanderFreq: 0.9,
  meanderPhase: -0.3,
  waveF1: 1.6,
  waveP1: -0.5,
  waveF2: 4.2,
  waveP2: 2.0,
};

const ARM_RIDGE_FIXTURE_LOG_R = [-0.5, 0.4, 0.9, 1.6];
// armExcessSurfaceShape's own two args (not geometry fields — see its
// signature in `arms/utils/armExcessSurfaceShape.ts`) and armColor's inputs,
// mirroring armRidgeDebugSample.wesl's H_LIGHT/EXCESS_SCALE_RATIO/
// YOUNG_FRACTION/RADIAL_T.
const ARM_RIDGE_FIXTURE_H_LIGHT = 2.5;
const ARM_RIDGE_FIXTURE_EXCESS_SCALE_RATIO = 1.4;
const ARM_RIDGE_FIXTURE_YOUNG_FRACTION = [0.2, 0.4, 0.6, 0.8];
const ARM_RIDGE_FIXTURE_RADIAL_T = [0.8, 0.6, 0.4, 0.2];

/**
 * armRidgeDebugSample.wesl's own per-sample lane order, computed the CPU
 * way: angle, fadeEnvelope, crossSigma, then `armRidgeFrameAt`'s
 * point/along/across/pole (the only probed path that reaches
 * `armRidgeCurvePoint`/`warpHeight`/`warpSurfaceFrame`, so a mismatch here
 * is the derivative/Gram-Schmidt/cross-product canary), then
 * excessSurfaceShape, then color.
 */
function armRidgeSampleCpuReference(): number[] {
  const out: number[] = [];
  for (let i = 0; i < ARM_RIDGE_FIXTURE_LOG_R.length; i++) {
    const arm = i % 2 === 0 ? ARM_RIDGE_FIXTURE_ARM_A : ARM_RIDGE_FIXTURE_ARM_B;
    const logR = ARM_RIDGE_FIXTURE_LOG_R[i]!;
    const radius = ARM_RIDGE_FIXTURE_GEOMETRY.armStartRadius * Math.exp(logR);
    const frame = armRidgeFrameAt(logR, ARM_RIDGE_FIXTURE_GEOMETRY, arm);
    const excess = armExcessSurfaceShape(
      radius,
      ARM_RIDGE_FIXTURE_GEOMETRY,
      ARM_RIDGE_FIXTURE_H_LIGHT,
      ARM_RIDGE_FIXTURE_EXCESS_SCALE_RATIO,
    );
    const color = armColor(ARM_RIDGE_FIXTURE_YOUNG_FRACTION[i]!, ARM_RIDGE_FIXTURE_RADIAL_T[i]!);
    out.push(
      armRidgeAngle(logR, ARM_RIDGE_FIXTURE_GEOMETRY, arm),
      armFadeEnvelope(radius, ARM_RIDGE_FIXTURE_GEOMETRY, arm),
      armCrossSigma(radius, ARM_RIDGE_FIXTURE_GEOMETRY, ARM_RIDGE_FIXTURE_TUNING),
      ...frame.point,
      ...frame.along,
      ...frame.across,
      ...frame.pole,
      excess,
      ...color,
    );
  }
  return out;
}

/**
 * The exercise. Booting alone would have missed most of what the field
 * refactor touches: the debug views, the reduced-resolution targets and the
 * extras path only encode passes (and only rebuild bind groups) once switched
 * on, so each is switched on AND back off here.
 */
function buildSteps(url: string, sections: SectionRow[]): readonly ExerciseStep[] {
  const debugViews = ['Dust view', 'ISM map view', 'Orientation view', 'Bubble view'];
  const steps: ExerciseStep[] = [
    {
      name: 'boot',
      run: async (page) => {
        // `?probeReadback` is what makes Viewport.tsx put the engine handle
        // on `window` for the step below — see its own doc.
        await page.goto(`${url}/?probeReadback`, { waitUntil: 'load', timeout: BOOT_TIMEOUT_MS });
        const fallback = page.getByText('WebGPU is required');
        const loading = page.getByText('Initializing WebGPU');
        await Promise.race([
          loading.waitFor({ state: 'detached', timeout: BOOT_TIMEOUT_MS }),
          fallback.waitFor({ state: 'visible', timeout: BOOT_TIMEOUT_MS }),
        ]);
        if (await fallback.isVisible()) {
          throw new Error('engine refused to boot — the WebGPU fallback card is showing');
        }
      },
    },
    {
      // The boot preset (defaultGalaxyIsmMapParams.ts) is `generator: 'fluid'`
      // with 144 steps, so `setParams` in Viewport.tsx already dispatched
      // `ringReduce` and scheduled the CPU `ismMapData` readback before this
      // step runs — no preset picking needed, just enough settle for both
      // async landings (see the field renderer's `ismMap` stage row).
      name: 'readback:ringMeans',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const readback = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            return {
              ok: false as const,
              reason: 'no __probeEngine — the probeReadback gate never installed it',
            };
          }
          const map = bridge.getIsmMapData();
          if (!map) return { ok: false as const, reason: 'getIsmMapData() is still null' };
          // Now rejects on a mapAsync failure or decode throw (createReadbackQueue.ts's
          // `onError`) instead of hanging page.evaluate forever — caught here so a
          // GPU-side failure reports as a normal step FAIL, not a stuck probe run.
          let gpuMeans: Float32Array;
          try {
            gpuMeans = await bridge.probe.requestRingMeansReadback();
          } catch (err) {
            return {
              ok: false as const,
              reason: `requestRingMeansReadback rejected — ${err instanceof Error ? err.message : String(err)}`,
            };
          }
          // Typed arrays don't survive page.evaluate's return serialization
          // as themselves — plain arrays do.
          return {
            ok: true as const,
            az: map.az,
            rings: map.rings,
            rMin: map.rMin,
            rMax: map.rMax,
            data: Array.from(map.data),
            gpuMeans: Array.from(gpuMeans),
          };
        });
        if (!readback.ok) throw new Error(`readback:ringMeans — ${readback.reason}`);

        const cpuMap: GalaxyIsmMap = {
          az: readback.az,
          rings: readback.rings,
          rMin: readback.rMin,
          rMax: readback.rMax,
          data: Float32Array.from(readback.data),
        };
        const cpuMeans = ismMapRingMeans(cpuMap, (texel) => texel.dust);
        if (cpuMeans.length !== readback.gpuMeans.length) {
          throw new Error(
            `readback:ringMeans — length mismatch: CPU ${cpuMeans.length}, GPU ${readback.gpuMeans.length}`,
          );
        }
        let maxDiff = 0;
        let maxRing = -1;
        for (let ring = 0; ring < cpuMeans.length; ring++) {
          const diff = Math.abs(cpuMeans[ring]! - readback.gpuMeans[ring]!);
          if (diff > maxDiff) {
            maxDiff = diff;
            maxRing = ring;
          }
        }
        console.error(
          `  readback:ringMeans max |CPU-GPU| = ${maxDiff.toExponential(3)} at ring ${maxRing} ` +
            `(tolerance ${RING_MEANS_TOLERANCE.toExponential(3)})`,
        );
        if (maxDiff > RING_MEANS_TOLERANCE) {
          throw new Error(
            `readback:ringMeans — ring ${maxRing}: CPU ${cpuMeans[maxRing]} vs GPU ` +
              `${readback.gpuMeans[maxRing]}, diff ${maxDiff} exceeds tolerance ${RING_MEANS_TOLERANCE}`,
          );
        }
      },
    },
    {
      // The fluid generator is a pure function of its params, so the boot map and
      // a rebuild at the same params must match bit for bit. Rebuilds via a
      // `steps` nudge and back, since an unchanged tuning does not rebuild.
      name: 'readback:ismMapFluidDeterminism',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const result = await page.evaluate(async (fluid) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) return { ok: false as const, reason: 'no __probeEngine' };
          const first = bridge.getIsmMapData();
          if (!first) return { ok: false as const, reason: 'getIsmMapData() is still null' };
          const t0 = performance.now();
          let second = first;
          for (const steps of [fluid.steps - 1, fluid.steps]) {
            const prev = bridge.getIsmMapData();
            bridge.setFieldTuning({ ismMapFluid: { ...fluid, steps } });
            for (let i = 0; i < 600 && bridge.getIsmMapData() === prev; i++) {
              await new Promise((resolve) => setTimeout(resolve, 50));
            }
            second = bridge.getIsmMapData() ?? first;
          }
          const ms = performance.now() - t0;
          if (!second || second === first) {
            return { ok: false as const, reason: 'the rebuilt map never landed' };
          }
          let differing = 0;
          let firstDiff = -1;
          for (let i = 0; i < first.data.length; i++) {
            if (first.data[i] !== second.data[i]) {
              if (firstDiff < 0) firstDiff = i;
              differing++;
            }
          }
          return { ok: true as const, differing, firstDiff, total: first.data.length, ms };
        }, DEFAULT_GALAXY_FIELD_TUNING.ismMapFluid);
        if (!result.ok) throw new Error(`readback:ismMapFluidDeterminism — ${result.reason}`);
        if (result.differing > 0) {
          throw new Error(
            `readback:ismMapFluidDeterminism — ${result.differing} of ${result.total} floats differ ` +
              `between two builds at the same params (first at ${result.firstDiff})`,
          );
        }
        console.error(
          `  readback:ismMapFluidDeterminism two builds bit-identical (${result.total} floats, two rebuilds ${result.ms.toFixed(0)} ms)`,
        );
      },
    },
    {
      // A numeric-validation exception (armRidge.wesl has no
      // non-GPU path to check its output against) — same shape as
      // `readback:ringMeans` above, minus the ismMap generator dependency:
      // `requestArmRidgeSampleReadback` dispatches its own fixed compute
      // kernel and maps its output straight back.
      name: 'readback:armRidgeSample',
      run: async (page) => {
        const gpuSamples = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:armRidgeSample — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          const data = await bridge.probe.requestArmRidgeSampleReadback();
          return Array.from(data);
        });

        const cpuSamples = armRidgeSampleCpuReference();
        if (cpuSamples.length !== gpuSamples.length) {
          throw new Error(
            `readback:armRidgeSample — length mismatch: CPU ${cpuSamples.length}, GPU ${gpuSamples.length}`,
          );
        }
        let maxDiff = 0;
        let maxIndex = -1;
        for (let i = 0; i < cpuSamples.length; i++) {
          const diff = Math.abs(cpuSamples[i]! - gpuSamples[i]!);
          if (diff > maxDiff) {
            maxDiff = diff;
            maxIndex = i;
          }
        }
        console.error(
          `  readback:armRidgeSample max |CPU-GPU| = ${maxDiff.toExponential(3)} at lane ${maxIndex} ` +
            `(tolerance ${ARM_RIDGE_SAMPLE_TOLERANCE.toExponential(3)})`,
        );
        if (maxDiff > ARM_RIDGE_SAMPLE_TOLERANCE) {
          throw new Error(
            `readback:armRidgeSample — lane ${maxIndex}: CPU ${cpuSamples[maxIndex]} vs GPU ` +
              `${gpuSamples[maxIndex]}, diff ${maxDiff} exceeds tolerance ${ARM_RIDGE_SAMPLE_TOLERANCE}`,
          );
        }
      },
    },
    {
      // A numeric-validation exception for ismMapDustCdfScan.wesl.
      // `requestIsmMapDustCdfScanReadback` dispatches
      // its own small fixture and hands the fixture's raw texel data BACK
      // alongside the GPU prefix — the CPU reference below runs the real
      // `buildIsmMapDustCdf` over that same data, no hand-duplicated
      // fixture literal to drift out of sync with the shader's own.
      //
      // The density callback below is not a bare channel read: it mirrors
      // dustParticleCloud.ts's density() closure exactly
      // (ring-mean-normalised, capped by the SAME
      // `ringCap` the GPU fixture dispatched with), so this comparison
      // proves `dustPlacementCap` is live on the GPU path, not just that a
      // bare-channel scan still agrees with itself.
      name: 'readback:ismMapDustCdfScan',
      run: async (page) => {
        const readback = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:ismMapDustCdfScan — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          return bridge.probe.requestIsmMapDustCdfScanReadback();
        });

        const cpuMap: GalaxyIsmMap = {
          az: readback.grid.az,
          rings: readback.grid.rings,
          rMin: readback.grid.rMin,
          rMax: readback.grid.rMax,
          data: Float32Array.from(readback.data),
        };
        const ringMeans = ismMapRingMeans(cpuMap, (texel) => texel.dust);
        const globalMean = arrayMean(ringMeans);
        const cap = readback.ringCap;
        const cpuCdf = buildIsmMapDustCdf(cpuMap, (texel, radius) => {
          const ring = ismMapRingIndexForRadius(radius, cpuMap.rings, cpuMap.rMin, cpuMap.rMax);
          const ringMean = ringMeans[ring]!;
          if (texel.dust <= 0 || ringMean <= 0 || globalMean <= 0) return 0;
          const local = texel.dust / ringMean;
          const capped = cap > 0 ? Math.min(local, cap) : local;
          return (ringMean / globalMean) * capped;
        });
        if (cpuCdf.prefix.length !== readback.prefix.length) {
          throw new Error(
            `readback:ismMapDustCdfScan — length mismatch: CPU ${cpuCdf.prefix.length}, GPU ${readback.prefix.length}`,
          );
        }
        let maxDiff = 0;
        let maxIndex = -1;
        for (let i = 0; i < cpuCdf.prefix.length; i++) {
          const diff = Math.abs(cpuCdf.prefix[i]! - readback.prefix[i]!);
          if (diff > maxDiff) {
            maxDiff = diff;
            maxIndex = i;
          }
        }
        console.error(
          `  readback:ismMapDustCdfScan max |CPU-GPU| = ${maxDiff.toExponential(3)} at texel ${maxIndex} ` +
            `(tolerance ${ISM_MAP_DUST_CDF_SCAN_TOLERANCE.toExponential(3)})`,
        );
        if (maxDiff > ISM_MAP_DUST_CDF_SCAN_TOLERANCE) {
          throw new Error(
            `readback:ismMapDustCdfScan — texel ${maxIndex}: CPU ${cpuCdf.prefix[maxIndex]} vs GPU ` +
              `${readback.prefix[maxIndex]}, diff ${maxDiff} exceeds tolerance ${ISM_MAP_DUST_CDF_SCAN_TOLERANCE}`,
          );
        }

        // The placement's binary search assumes a non-decreasing prefix
        // buffer, which is ASSERTED, not proven (float
        // non-associativity across the tree-scan/fold boundary could in
        // principle produce a tiny local decrease). Check it on the real
        // GPU output rather than argue it analytically.
        let decreaseIndex = -1;
        for (let i = 1; i < readback.prefix.length; i++) {
          if (readback.prefix[i]! < readback.prefix[i - 1]!) {
            decreaseIndex = i;
            break;
          }
        }
        if (decreaseIndex >= 0) {
          throw new Error(
            `readback:ismMapDustCdfScan — prefix buffer decreases at texel ${decreaseIndex}: ` +
              `${readback.prefix[decreaseIndex - 1]} -> ${readback.prefix[decreaseIndex]} ` +
              `(Tasks 7/8's binary search needs a non-decreasing prefix)`,
          );
        }
        console.error(
          '  readback:ismMapDustCdfScan prefix buffer is non-decreasing across all texels',
        );
      },
    },
    {
      // A numeric-validation exception — placeDust.wesl has no
      // CPU reference to diff against (unlike ringMeans/ismMapDustCdfScan
      // above, it's a fresh algorithm, not a port of a still-live CPU
      // twin): what's checked instead is three
      // properties — (1) determinism: two independent dispatches at the
      // same (seed, grid) must be bit-identical, no epsilon slack;
      // (2) count matches `computePlaceDustBudget`'s own CPU budget math
      // for the boot preset; (3) the survival floor is OBSERVABLE — at
      // least one record's amplitude reads exactly 0, not merely absent.
      name: 'readback:placeDust',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const first = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:placeDust — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          const landed = await bridge.probe.requestDustPlacementReadback();
          if (!landed) return null;
          return {
            count: landed.count,
            records: Array.from(landed.records),
            mass: Array.from(landed.mass),
            renormScale: landed.renormScale,
          };
        });
        if (!first) {
          throw new Error(
            'readback:placeDust — requestDustPlacementReadback() returned null at boot (no dust reserved)',
          );
        }

        const second = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestDustPlacementReadback();
          return landed ? Array.from(landed.records) : null;
        });
        if (!second) {
          throw new Error(
            'readback:placeDust — second requestDustPlacementReadback() returned null',
          );
        }

        // (1) Determinism — bit-identical, no tolerance: two dispatches at
        // the same (seed, grid) are the SAME pure function of a stateless
        // hash, not two independent random draws.
        if (first.records.length !== second.length) {
          throw new Error(
            `readback:placeDust — length mismatch across two dispatches: ${first.records.length} vs ${second.length}`,
          );
        }
        let mismatchIndex = -1;
        for (let i = 0; i < first.records.length; i++) {
          if (first.records[i] !== second[i]) {
            mismatchIndex = i;
            break;
          }
        }
        if (mismatchIndex >= 0) {
          throw new Error(
            `readback:placeDust — non-deterministic at float ${mismatchIndex}: ` +
              `${first.records[mismatchIndex]} vs ${second[mismatchIndex]} (expected bit-identical)`,
          );
        }
        console.error(`  readback:placeDust two dispatches bit-identical (${first.count} records)`);

        // (2) Count matches computePlaceDustBudget's own CPU budget math for
        // the boot preset (defaultGalaxyGenerationParams.ts's MILKY_WAY_GALAXY_PARAMS
        // + DEFAULT_GALAXY_DUST_PARAMS — the same params/tuning the tool boots with).
        const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const expectedBudget = computePlaceDustBudget(geometry, DEFAULT_GALAXY_DUST_PARAMS);
        if (!expectedBudget) {
          throw new Error(
            'readback:placeDust — CPU computePlaceDustBudget returned null for the boot preset',
          );
        }
        if (first.count !== expectedBudget.count) {
          throw new Error(
            `readback:placeDust — count ${first.count} does not match computePlaceDustBudget's own budget math (${expectedBudget.count})`,
          );
        }
        console.error(`  readback:placeDust count matches budget math (${first.count})`);

        // (2.5) The survivor-sum renorm — ringReduce.wesl's
        // csSurvivorSum output must match a CPU recomputation of
        // dustParticleCloud.ts's own formula (`massPerR2 =
        // totalMass / sumR2`) over the SAME GPU-placed mass array `first.mass`
        // came from. `expectedBudget.totalMass` is the SAME pure CPU value
        // `dispatchSurvivorSum` was packed with, so a mismatch here can only
        // come from the GPU REDUCTION itself. This reads `dustRenormBuffer`
        // directly (`readDustRenormScale`) — the SAME buffer the compute
        // kernel wrote — so on its own it cannot tell a correct reduction
        // from a fragment shader that never reads that buffer at all; see
        // (2.6) below for the check that closes that gap.
        const sumR2 = first.mass.reduce((sum, m) => sum + m, 0);
        const expectedScale = sumR2 > 0 ? expectedBudget.totalMass / sumR2 : 0;
        const scaleAbsErr = Math.abs(first.renormScale - expectedScale);
        const scaleRelErr = scaleAbsErr / Math.max(Math.abs(expectedScale), 1e-12);
        if (scaleRelErr > 1e-4) {
          throw new Error(
            `readback:placeDust — survivor-sum renorm scale mismatch: GPU ${first.renormScale} vs CPU recomputation ${expectedScale} (sumR2=${sumR2}, totalMass=${expectedBudget.totalMass}, relErr=${scaleRelErr})`,
          );
        }
        console.error(
          `  readback:placeDust survivor-sum renorm scale matches CPU recomputation (gpu=${first.renormScale}, cpu=${expectedScale}, sumR2=${sumR2})`,
        );

        // (2.6) The CONSUMING multiply — dustMap/fragment.wesl:77's
        // `coeff = rec.amplitude * dustRenorm[0] * sqrt(...)` — must actually
        // run. (2.5) above only proves the REDUCTION is correct; it reads
        // `dustRenormBuffer` the same way the fragment shader does, so a
        // dropped/misrouted multiply in the shader would leave (2.5) (and
        // every other step in this file) passing. This drives a `dust.tau`
        // -ONLY tuning change — `computePlaceDustBudget`'s `totalMass` is
        // `dust.tau * 2*PI*weightedSigma2` (a pure multiply on tau), and tau
        // feeds nothing else placement-related (not the CDF, not the
        // survival floor, not the RNG seed) — so the SAME particles survive
        // at the SAME positions, only `dustRenorm[0]` moves, by EXACTLY the
        // tau ratio. `requestDustMapChannelSum` (`readTextureChannelSum.ts`
        // reused, texture-agnostic) sums the WHOLE rendered `dustMapTex`
        // (every rgba16float channel, every texel) — a value that only
        // exists because `dustMap/fragment.wesl` actually ran and actually
        // multiplied by `dustRenorm[0]` (its `coeff`, hence every `slices`
        // term, is linear in that one uniform even through the shader's
        // `max(x, 0)` clamps, since a POSITIVE scalar multiply preserves
        // sign — see `readTextureChannelSum.ts`'s own doc). A
        // dropped multiply, or `dustRenorm` bound to the wrong buffer, or a
        // buffer stuck at 1.0, all leave this sum UNCHANGED by the tau
        // change — this assertion fails in every one of those cases.
        const TAU_PROBE_MULTIPLIER = 2;
        const before = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestDustMapChannelSum();
        });
        await page.evaluate(
          async ({ dust, tau }) => {
            const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
              .__probeEngine;
            bridge!.setFieldTuning({ dust: { ...dust, tau } });
          },
          {
            dust: DEFAULT_GALAXY_DUST_PARAMS,
            tau: DEFAULT_GALAXY_DUST_PARAMS.tau * TAU_PROBE_MULTIPLIER,
          },
        );
        await settleFrames(page, SETTLE_FRAMES);
        const after = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestDustMapChannelSum();
        });
        // Restore before any later step (the floor-fixture fixture right
        // below also resets `dust` wholesale, but this assertion must not
        // depend on that ordering to leave the tuning clean).
        await page.evaluate(async (dust) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ dust });
        }, DEFAULT_GALAXY_DUST_PARAMS);
        await settleFrames(page, SETTLE_FRAMES);

        if (!(Math.abs(before) > 1e-6)) {
          throw new Error(
            `readback:placeDust — dustMapTex channel sum is ~0 before the tau change (${before}); cannot observe a multiplicative response against a near-zero baseline`,
          );
        }
        const observedRatio = after / before;
        const ratioRelErr = Math.abs(observedRatio - TAU_PROBE_MULTIPLIER) / TAU_PROBE_MULTIPLIER;
        if (ratioRelErr > 1e-3) {
          throw new Error(
            `readback:placeDust — dustMapTex did not respond to the Larson renorm scale: before=${before}, after=${after}, ` +
              `observed ratio=${observedRatio} (expected ${TAU_PROBE_MULTIPLIER} from a ${TAU_PROBE_MULTIPLIER}x tau change), relErr=${ratioRelErr} — ` +
              'dustMap/fragment.wesl may not be reading dustRenorm[0], or reading the wrong buffer',
          );
        }
        console.error(
          `  readback:placeDust dustMapTex responds to the Larson renorm scale (before=${before.toFixed(4)}, after=${after.toFixed(4)}, ratio=${observedRatio.toFixed(6)} vs expected ${TAU_PROBE_MULTIPLIER})`,
        );

        // (3) Survival-floor zeroing is OBSERVABLE — amplitude sits at lane 3
        // of every FIELD_COMPONENT_FLOATS-wide record (records.wesl's own
        // layout: invCovDiagonal.xyz then amplitude). Not sampled from
        // `first` (the BOOT preset's own live dust dispatch,
        // `dustPlacementCap` at its generous default of 2): under that
        // tuning the floor only fires for the rare particle whose child
        // scatter happens to drift into a true gap, observed swinging 0-7
        // out of 6500 across separate probe runs of IDENTICAL code (GPU
        // float noise in the fluid ISM map's own reductions, the same class
        // of noise `RING_MEANS_TOLERANCE`'s own doc documents), and landing
        // on exactly 0 makes the assertion flaky, not the shader.
        //
        // A dedicated, DETERMINISTIC fixture is driven instead, through the
        // SAME production `setFieldTuning` API the "survives a tuning
        // change" steps below use:
        // `dust.cloud.dustPlacementCap`, driven well BELOW
        // `DUST_SURVIVAL_FLOOR_FRAC` itself (0.01, placeDust.wesl's own
        // mirrored constant), flattens the placement CDF (dustParticleCloud.ts's
        // own `density()`: `capped = min(local, cap)`) toward ring-AREA-
        // uniform — almost every texel's true local ratio exceeds this tiny
        // cap and so clamps to the SAME weight, leaving placement dominated
        // by ring geometry rather than the map's real structure. Since a
        // dust filament typically covers a MINORITY of a ring's azimuthal
        // span, an area-uniform pick lands the MAJORITY of complexes where
        // the map's TRUE (uncapped) density is well under that ring's mean
        // — a large, noise-dominating floor-miss population, not a handful.
        // Calibrated empirically: 0.01 (= the floor fraction itself) only
        // pushed the miss count to ~106/6500; the effect SATURATES quickly
        // past that (0.001 -> ~247/6500, 0.0001 -> ~270/6500, diminishing
        // returns past an order of magnitude below the floor) — this map's
        // dust structure isn't confined to a small enough azimuthal sliver
        // for area-uniform placement to miss the floor much more often than
        // that. 0.001 is picked as the plateau's near-top with a clean,
        // legible value. The survival check itself
        // (`dustSample >= DUST_SURVIVAL_FLOOR_FRAC * ringMean`,
        // placeDust.wesl) reads the RAW map, never the capped CDF, so this
        // fixture changes WHERE particles land, not what "below the floor"
        // means.
        const FLOOR_FIXTURE_CAP = 0.001;
        await page.evaluate(
          async ({ dust, cap }) => {
            const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
              .__probeEngine;
            bridge!.setFieldTuning({
              dust: { ...dust, cloud: { ...dust.cloud, dustPlacementCap: cap } },
            });
          },
          { dust: DEFAULT_GALAXY_DUST_PARAMS, cap: FLOOR_FIXTURE_CAP },
        );
        await settleFrames(page, SETTLE_FRAMES);

        const floorFixture = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestDustPlacementReadback();
          if (!landed) return null;
          return { count: landed.count, records: Array.from(landed.records) };
        });
        if (!floorFixture) {
          throw new Error(
            `readback:placeDust — requestDustPlacementReadback() returned null under the survival-floor fixture (dustPlacementCap=${FLOOR_FIXTURE_CAP})`,
          );
        }
        let zeroAmplitudeCount = 0;
        for (let i = 0; i < floorFixture.count; i++) {
          if (floorFixture.records[i * FIELD_COMPONENT_FLOATS + 3] === 0) zeroAmplitudeCount++;
        }
        // A real margin over the noise this fixture exists to swamp (that
        // noise swung 0-7/6500 under the UNCAPPED boot tuning, observed
        // across multiple runs of identical code) — not a bare >0, which
        // would still
        // flake if the fixture's own effect were ever marginal. 100 sits
        // comfortably under this fixture's own measured range (~247-270/6500
        // at cap 0.001/0.0001) while staying an order of magnitude above
        // anything the baseline float noise alone produced.
        const MIN_FLOOR_MISSES = 100;
        if (zeroAmplitudeCount < MIN_FLOOR_MISSES) {
          throw new Error(
            `readback:placeDust — only ${zeroAmplitudeCount}/${floorFixture.count} records zeroed under the survival-floor fixture (dustPlacementCap=${FLOOR_FIXTURE_CAP}), expected at least ${MIN_FLOOR_MISSES} — the fixture's own flattened-CDF effect should dominate any float noise; this few suggests the fixture itself isn't taking effect`,
          );
        }
        console.error(
          `  readback:placeDust survival floor zeroed ${zeroAmplitudeCount}/${floorFixture.count} records under the fixture (dustPlacementCap=${FLOOR_FIXTURE_CAP})`,
        );

        // Restore the boot tuning — later steps in this same page session
        // (the "survives a tuning change" steps below, every section/slider
        // step after this one) assume the DEFAULT dust tuning is live.
        await page.evaluate(async (dust) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ dust });
        }, DEFAULT_GALAXY_DUST_PARAMS);
        await settleFrames(page, SETTLE_FRAMES);

        // Mode 1 (smoothDisc, the no-map fallback) — placeDust.wesl's OWN
        // in-shader gate forces this mode whenever generatorIsFluid is
        // false, so requesting the readback with `forceGeneratorIsFluid:
        // false` exercises the branch buildClusteredDiscPlacementChild's
        // mode 1 owns. Deliberately NOT `setFieldTuning({ ismMap: { generator:
        // 'none' } })` — that DOES flip the tuning for real and hits an
        // unrelated bug in `ismMapGenerator.rebuild`'s own
        // disabled-generator clear path (its `writeTexture` calls target
        // `ismMapTex`/`ismMapDustBlurTex`/`ismMapCartesianTex`, none of
        // which carry `COPY_DST`). `forceGeneratorIsFluid` overrides only
        // placeDust.wesl's OWN uniform for this one dispatch, leaving the
        // live tuning (and every other texture) untouched.
        const smoothFirst = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestDustPlacementReadback({
            forceGeneratorIsFluid: false,
          });
          if (!landed) return null;
          return { count: landed.count, records: Array.from(landed.records) };
        });
        if (!smoothFirst) {
          throw new Error(
            'readback:placeDust (smoothDisc) — requestDustPlacementReadback() returned null',
          );
        }
        const smoothSecond = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestDustPlacementReadback({
            forceGeneratorIsFluid: false,
          });
          return landed ? Array.from(landed.records) : null;
        });
        if (!smoothSecond) {
          throw new Error(
            'readback:placeDust (smoothDisc) — second requestDustPlacementReadback() returned null',
          );
        }

        if (smoothFirst.records.length !== smoothSecond.length) {
          throw new Error(
            `readback:placeDust (smoothDisc) — length mismatch across two dispatches: ${smoothFirst.records.length} vs ${smoothSecond.length}`,
          );
        }
        let smoothMismatchIndex = -1;
        for (let i = 0; i < smoothFirst.records.length; i++) {
          if (smoothFirst.records[i] !== smoothSecond[i]) {
            smoothMismatchIndex = i;
            break;
          }
        }
        if (smoothMismatchIndex >= 0) {
          throw new Error(
            `readback:placeDust (smoothDisc) — non-deterministic at float ${smoothMismatchIndex}: ` +
              `${smoothFirst.records[smoothMismatchIndex]} vs ${smoothSecond[smoothMismatchIndex]} (expected bit-identical)`,
          );
        }
        console.error(
          `  readback:placeDust (smoothDisc) two dispatches bit-identical (${smoothFirst.count} records)`,
        );

        // computePlaceDustBudget never reads tuning.ismMap.generator — the
        // reservation count must be UNCHANGED from the mapDensity check above.
        if (smoothFirst.count !== expectedBudget.count) {
          throw new Error(
            `readback:placeDust (smoothDisc) — count ${smoothFirst.count} does not match computePlaceDustBudget's own budget math (${expectedBudget.count})`,
          );
        }
        console.error(
          `  readback:placeDust (smoothDisc) count matches budget math (${smoothFirst.count})`,
        );

        // dustParticleCloud.ts's smoothDisc path never runs the survival
        // filter (alive is always true off the map path)
        // — matching the CPU exactly means EVERY record's amplitude is
        // nonzero here, the mirror image of the mapDensity assertion above.
        let smoothZeroAmplitudeCount = 0;
        for (let i = 0; i < smoothFirst.count; i++) {
          if (smoothFirst.records[i * FIELD_COMPONENT_FLOATS + 3] === 0) smoothZeroAmplitudeCount++;
        }
        if (smoothZeroAmplitudeCount > 0) {
          throw new Error(
            `readback:placeDust (smoothDisc) — ${smoothZeroAmplitudeCount}/${smoothFirst.count} records have amplitude exactly 0; the CPU smoothDisc path never zeroes (no survival filter off the map path)`,
          );
        }
        console.error(
          `  readback:placeDust (smoothDisc) no records zeroed, matching the CPU's own no-survival-filter behaviour`,
        );
      },
    },
    {
      // A numeric-validation exception — placeArmSpurCloud.wesl
      // has no CPU reference to diff against either (a fresh shader, not a
      // port of a still-live CPU twin's exact bytes). Checked instead: (1)
      // determinism, same bit-identical bar placeDust's own check sets; (2)
      // count matches deriveArmSpurCloudCount's own CPU budget math for the
      // boot preset; (3) liveness — every record's amplitude is finite and
      // positive, the mirror image of placeDust's survival-floor check: the
      // CPU original (buildArmSpurParticleCloud) never zeroes an individual
      // placed sprite, so NONE zeroed here is the matching behaviour, not a
      // gap; (4) flux parity: the
      // vitest ledger can only check `buildGalaxyFieldMixture`'s debit/credit
      // BOOKKEEPING (`galaxyFieldFluxLedger.test.ts`'s own doc), not that the
      // SHADER actually encodes that much flux — this is the one place in
      // the repo that executes the WGSL, so it is the one place that check
      // can honestly live.
      name: 'readback:placeArmSpurCloud',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const first = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:placeArmSpurCloud — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          const landed = await bridge.probe.requestArmSpurCloudPlacementReadback();
          if (!landed) return null;
          return {
            count: landed.count,
            offset: landed.offset,
            flux: landed.flux,
            records: Array.from(landed.records),
            fluxWeight: Array.from(landed.fluxWeight),
            renormScale: landed.renormScale,
          };
        });
        if (!first) {
          throw new Error(
            "readback:placeArmSpurCloud — requestArmSpurCloudPlacementReadback() returned null at boot (no spur cloud reserved — expected one under the boot preset's default arms.spurs.enabled=true)",
          );
        }

        const second = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestArmSpurCloudPlacementReadback();
          return landed ? Array.from(landed.records) : null;
        });
        if (!second) {
          throw new Error(
            'readback:placeArmSpurCloud — second requestArmSpurCloudPlacementReadback() returned null',
          );
        }

        // (1) Determinism — bit-identical, no tolerance: two dispatches at
        // the same seed are the SAME pure function of a stateless hash.
        if (first.records.length !== second.length) {
          throw new Error(
            `readback:placeArmSpurCloud — length mismatch across two dispatches: ${first.records.length} vs ${second.length}`,
          );
        }
        let mismatchIndex = -1;
        for (let i = 0; i < first.records.length; i++) {
          if (first.records[i] !== second[i]) {
            mismatchIndex = i;
            break;
          }
        }
        if (mismatchIndex >= 0) {
          throw new Error(
            `readback:placeArmSpurCloud — non-deterministic at float ${mismatchIndex}: ` +
              `${first.records[mismatchIndex]} vs ${second[mismatchIndex]} (expected bit-identical)`,
          );
        }
        console.error(
          `  readback:placeArmSpurCloud two dispatches bit-identical (${first.count} records)`,
        );

        // (2) Count matches deriveArmSpurCloudCount's own CPU budget math
        // for the boot preset (MILKY_WAY_GALAXY_PARAMS + the tool's own
        // DEFAULT_GALAXY_FIELD_TUNING — fieldTuningSlice.ts's own initial
        // state, so this is the SAME tuning the boot page actually runs).
        const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const spurArms = buildArmSpurs(
          geometry,
          DEFAULT_GALAXY_FIELD_TUNING.arms.spurs,
          geometry.seed,
        );
        const expectedCount = deriveArmSpurCloudCount(
          spurArms,
          geometry,
          DEFAULT_GALAXY_FIELD_TUNING,
        );
        if (first.count !== expectedCount) {
          throw new Error(
            `readback:placeArmSpurCloud — count ${first.count} does not match deriveArmSpurCloudCount's own budget math (${expectedCount})`,
          );
        }
        console.error(`  readback:placeArmSpurCloud count matches budget math (${first.count})`);

        // (2.5) The flux-weight-sum renorm — ringReduce.wesl's
        // csArmSpurFluxWeightSum output must match a CPU sum of the read-back
        // flux weights (a bare '1/weightSum',
        // NOT 'spurFlux/weightSum' — placeArmSpurCloud.wesl already bakes
        // spurFlux into 'flux' itself, that file's own doc). This reads
        // `spurCloudRenormBuffer` directly (`renormScale`, the SAME buffer
        // the compute kernel wrote), so on its own it cannot tell a correct
        // reduction from a fragment shader that never reads that buffer at
        // all — see (2.6) below for the check that closes that gap.
        const weightSum = first.fluxWeight.reduce((sum, w) => sum + w, 0);
        const expectedScale = weightSum > 0 ? 1 / weightSum : 0;
        const scaleAbsErr = Math.abs(first.renormScale - expectedScale);
        const scaleRelErr = scaleAbsErr / Math.max(Math.abs(expectedScale), 1e-12);
        if (scaleRelErr > 1e-4) {
          throw new Error(
            `readback:placeArmSpurCloud — flux-weight-sum renorm scale mismatch: GPU ${first.renormScale} vs CPU recomputation ${expectedScale} (weightSum=${weightSum}, relErr=${scaleRelErr})`,
          );
        }
        console.error(
          `  readback:placeArmSpurCloud flux-weight-sum renorm scale matches CPU recomputation (gpu=${first.renormScale}, cpu=${expectedScale}, weightSum=${weightSum})`,
        );

        // (2.6) The CONSUMING multiply — fieldSplat/renorm.wesl's
        // fieldRenormScale, its spurCloudRenorm[0] branch — must actually run.
        // (2.5) above only proves the REDUCTION is correct; the existing (4)
        // flux-parity check below only proves the RAW (pre-renorm) per-record
        // amplitude is correct; neither reads the ACTUAL rendered pixels, so
        // a dropped/misrouted multiply (or a range-gate that never matches
        // 'input.inst') would leave both passing.
        //
        // Two simpler shapes do not work: (1) a
        // whole-field-sum comparison — even isolated via an exact flux-share
        // boundary — is NOT clean, the ridge chain carries residual emission
        // at those boundaries unrelated to the renorm; (2) an ABSOLUTE
        // comparison against a per-record color-weighted prediction (summing
        // `colorSum_i * amplitude_i * renormScale * TAU_ROOT3/sqrt(det_i)`)
        // must weight by colour (armColor is not a unit-sum RGB vector) and
        // still misses by ~1.5-1.7x:
        // `eye.w`/`debugView.w` (exposure/galaxyWeight, both baked into
        // the rendered texel by fieldSplat/fragment.wesl's fs) are additional
        // unknown-to-the-probe multipliers no amount of per-record CPU
        // recomputation can reach without re-deriving the whole frame-view
        // pipeline.
        //
        // `requestArmSpurCloudRenderedFluxSum` already isolates this
        // reservation's own instance range (drawn via `encodeSplatPass`'s
        // `firstInstance` through the REAL `fieldSplatPipe`/`fieldSplatBG`,
        // no ridge-chain contamination) — the check compares a RATIO of two
        // such isolated measurements instead of one to an absolute
        // prediction: every per-frame/per-record constant (color, exposure,
        // gauge, fade) is IDENTICAL across both and cancels. `arms.spurs.elongation`
        // is the driving knob (not `sizeScale`, which `deriveArmSpurCloudCount`'s
        // own coverage-preserving design keeps weightSum ~invariant to either
        // way — no discriminating power): elongation moves
        // `deriveArmSpurCloudCount` (hence weightSum, `deriveArmSpurCloudCount.ts`'s
        // own fluxWeight has no elongation term) WITHOUT moving spurFlux, so a
        // CORRECTLY renormalized tier's isolated rendered total is elongation-
        // INVARIANT by the amplitude := flux/(TAU_ROOT3*sigmas) identity — a
        // missing/wrong renorm instead renders raw totalFlux*weightSum, which
        // DOES move with elongation via weightSum's own count dependence.
        await setCutFloor(page, 0);
        const isolatedBefore = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestArmSpurCloudRenderedFluxSum();
        });
        if (isolatedBefore === null) {
          throw new Error(
            'readback:placeArmSpurCloud — requestArmSpurCloudRenderedFluxSum() returned null at boot (expected the boot reservation to be live)',
          );
        }
        await page.evaluate(async (arms) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({
            arms: { ...arms, spurs: { ...arms.spurs, elongation: arms.spurs.elongation * 1.2 } },
          });
        }, DEFAULT_GALAXY_FIELD_TUNING.arms);
        await settleFrames(page, SETTLE_FRAMES);
        const isolatedAfter = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestArmSpurCloudRenderedFluxSum();
        });
        await page.evaluate(async (arms) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ arms });
        }, DEFAULT_GALAXY_FIELD_TUNING.arms);
        await setCutFloor(page, FIELD_CALIBRATION.render.cutFloor);

        if (isolatedAfter === null) {
          throw new Error(
            'readback:placeArmSpurCloud — requestArmSpurCloudRenderedFluxSum() returned null after the elongation change',
          );
        }
        if (!(Math.abs(isolatedBefore) > 1e-6)) {
          throw new Error(
            `readback:placeArmSpurCloud — isolated rendered flux is ~0 before the elongation change (${isolatedBefore}); cannot observe an invariance response against a near-zero baseline`,
          );
        }
        const isolatedRatio = isolatedAfter / isolatedBefore;
        const isolatedRatioErr = Math.abs(isolatedRatio - 1);
        if (isolatedRatioErr > ARM_SPUR_CLOUD_FIELD_INVARIANCE_TOLERANCE) {
          throw new Error(
            `readback:placeArmSpurCloud — isolated rendered flux did not stay invariant under a spurs.elongation-only change: before=${isolatedBefore}, after=${isolatedAfter}, ` +
              `observed ratio=${isolatedRatio} (expected ~1), relErr=${isolatedRatioErr} — ` +
              "fieldSplat/renorm.wesl's fieldRenormScale may not be reading spurCloudRenorm[0], reading the wrong buffer, or gating the wrong slot range",
          );
        }
        console.error(
          `  readback:placeArmSpurCloud isolated rendered flux stays invariant under spurs.elongation (before=${isolatedBefore.toFixed(4)}, after=${isolatedAfter.toFixed(4)}, ratio=${isolatedRatio.toFixed(6)})`,
        );

        // (3) Liveness — every record's amplitude (lane 3 of every
        // FIELD_COMPONENT_FLOATS-wide record) is finite and strictly
        // positive. buildArmSpurParticleCloud never zeroes an individual
        // placed sprite (no survival filter on this tier, unlike dust's
        // map-density path) — a zero or non-finite amplitude here means the
        // weighted pick, the rejection loop, or the flux-weight math is
        // broken, not a legitimate CPU-matching cavity.
        let nonPositiveCount = 0;
        for (let i = 0; i < first.count; i++) {
          const amplitude = first.records[i * FIELD_COMPONENT_FLOATS + 3]!;
          if (!(Number.isFinite(amplitude) && amplitude > 0)) nonPositiveCount++;
        }
        if (nonPositiveCount > 0) {
          throw new Error(
            `readback:placeArmSpurCloud — ${nonPositiveCount}/${first.count} records have a non-finite or non-positive amplitude (expected every reserved slot live, no survival filter on this tier)`,
          );
        }
        console.error(
          `  readback:placeArmSpurCloud all ${first.count} records live (finite, positive amplitude)`,
        );

        // (4) Flux parity — independent reconstruction, not a self-consistency
        // tautology. `componentFlux` recovers each record's OWN flux from
        // amplitude+invCov via the SAME closed-form (2*PI)^1.5/sqrt(det)
        // integral the vitest ledger uses — algebraically this equals
        // `spurFlux * fluxWeight_i` ONLY if the shader's TAU_ROOT3 and
        // sigma-to-covariance packing are both correct (a wrong TAU_ROOT3
        // shows up directly as a scale error here). `fluxWeight_i` itself is
        // recomputed independently: `spriteRadius_i` is recovered from the
        // record's own `det(invCov)` (sigAlong*sigAcross*sigPole =
        // spriteRadius^3 * elongation * SPRITE_POLE_RATIO, the shader's own
        // sigma law), then `armExcessSurfaceShape` re-evaluates the radial
        // shape fresh at the record's own placed radius. Known gap: a
        // permutation of the three sigma factors that PRESERVES their
        // product would slip through (the product is symmetric under
        // permutation) — accepted, no cheaper independent signal exists
        // without also recovering the placement FRAME, which the record
        // does not carry.
        const geometryForFlux = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const hLight = discLightScaleLength(geometryForFlux);
        const excessScaleRatio = DEFAULT_GALAXY_FIELD_TUNING.arms.excessScaleRatio;
        const elongation = DEFAULT_GALAXY_FIELD_TUNING.arms.spurs.elongation;
        // placeArmSpurCloud.wesl's own SPRITE_POLE_RATIO — mirrored, no
        // parity test (same treatment armRidge.wesl gives its own
        // non-scalar-const mirrors; this one is a plain scalar but the
        // shader has no TS twin to test it against).
        const SPRITE_POLE_RATIO = 0.6;
        const TAU_ROOT3_TS = (2 * Math.PI) ** 1.5;

        let measuredRawFlux = 0;
        let expectedRawFlux = 0;
        for (let i = 0; i < first.count; i++) {
          const o = i * FIELD_COMPONENT_FLOATS;
          const xx = first.records[o + 0]!;
          const yy = first.records[o + 1]!;
          const zz = first.records[o + 2]!;
          const amplitude = first.records[o + 3]!;
          const xy = first.records[o + 4]!;
          const xz = first.records[o + 5]!;
          const yz = first.records[o + 6]!;
          const cx = first.records[o + 12]!;
          const cz = first.records[o + 14]!;
          const det =
            xx * (yy * zz - yz * yz) - xy * (xy * zz - yz * xz) + xz * (xy * yz - yy * xz);
          if (!(det > 0)) {
            throw new Error(
              `readback:placeArmSpurCloud — record ${i} has non-positive det(invCov)`,
            );
          }
          measuredRawFlux += (amplitude * TAU_ROOT3_TS) / Math.sqrt(det);

          const sigProduct = 1 / Math.sqrt(det);
          const spriteRadius = Math.cbrt(sigProduct / (elongation * SPRITE_POLE_RATIO));
          const placedRadius = Math.hypot(cx, cz);
          const shape = armExcessSurfaceShape(
            placedRadius,
            geometryForFlux,
            hLight,
            excessScaleRatio,
          );
          expectedRawFlux += first.flux * spriteRadius * spriteRadius * shape;
        }
        const fluxRelError = Math.abs(measuredRawFlux / expectedRawFlux - 1);
        if (!(fluxRelError < ARM_SPUR_CLOUD_FLUX_TOLERANCE)) {
          throw new Error(
            `readback:placeArmSpurCloud — flux parity failed: measured ${measuredRawFlux} vs expected ${expectedRawFlux} (relative error ${fluxRelError}, tolerance ${ARM_SPUR_CLOUD_FLUX_TOLERANCE})`,
          );
        }
        console.error(
          `  readback:placeArmSpurCloud flux parity: measured=${measuredRawFlux.toFixed(4)} expected=${expectedRawFlux.toFixed(4)} (relative error ${fluxRelError.toExponential(3)})`,
        );
      },
    },
    {
      // The regression this guards: a dust-only `setFieldTuning` re-zeroes the
      // spur range through `upload:field` without `place:spur` re-running to
      // refill it. A readback that always re-dispatches fresh (like the step
      // above) cannot see that — `probe.peekRecords`, driven off
      // `probe.spurCloudReservation`, reads the PRODUCTION buffer's own
      // current content through the SAME `setFieldTuning` -> `stepIsmMap()`
      // path a real dust slider drag takes.
      name: 'readback:placeArmSpurCloud (survives dust-only tuning change)',
      run: async (page) => {
        const before = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const reservation = bridge!.probe.spurCloudReservation;
          if (!reservation || reservation.count <= 0) return null;
          const records = await bridge!.probe.peekRecords(
            'field',
            reservation.offset,
            reservation.count,
          );
          return Array.from(records);
        });
        if (!before) {
          throw new Error(
            'readback:placeArmSpurCloud (survives dust-only tuning change) — spurCloudReservation is empty before the dust patch (nothing for peekRecords to read)',
          );
        }
        let beforeLive = 0;
        for (let i = 0; i < before.length / FIELD_COMPONENT_FLOATS; i++) {
          if (before[i * FIELD_COMPONENT_FLOATS + 3]! > 0) beforeLive++;
        }
        if (beforeLive === 0) {
          throw new Error(
            'readback:placeArmSpurCloud (survives dust-only tuning change) — every record already reads amplitude 0 BEFORE the dust-only patch; this step cannot tell a vanish from a pre-existing empty buffer',
          );
        }

        // A dust-only patch: touches `fieldTuning.dust` alone, which moves
        // `dustBudget` and so `fieldPack`, leaving `centralField` put.
        await page.evaluate(async (dust) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ dust: { ...dust, tau: dust.tau * 1.01 } });
        }, DEFAULT_GALAXY_FIELD_TUNING.dust);
        await settleFrames(page, SETTLE_FRAMES);

        const after = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const reservation = bridge!.probe.spurCloudReservation;
          if (!reservation || reservation.count <= 0) return null;
          const records = await bridge!.probe.peekRecords(
            'field',
            reservation.offset,
            reservation.count,
          );
          return Array.from(records);
        });
        if (!after) {
          throw new Error(
            'readback:placeArmSpurCloud (survives dust-only tuning change) — spurCloudReservation is empty after the dust patch (nothing for peekRecords to read)',
          );
        }
        let afterLive = 0;
        for (let i = 0; i < after.length / FIELD_COMPONENT_FLOATS; i++) {
          if (after[i * FIELD_COMPONENT_FLOATS + 3]! > 0) afterLive++;
        }
        if (afterLive === 0) {
          throw new Error(
            `readback:placeArmSpurCloud (survives dust-only tuning change) — VANISHED: ${beforeLive}/${before.length / FIELD_COMPONENT_FLOATS} records were live before a dust-only setFieldTuning patch, 0 after — upload:field zeroed the spur range and the place:spur stage row never re-ran to refill it`,
          );
        }
        console.error(
          `  readback:placeArmSpurCloud survives a dust-only tuning change (${beforeLive} live before, ${afterLive} live after)`,
        );
      },
    },
    {
      // A numeric-validation exception — placeArmCloud.wesl has no CPU
      // reference to diff against either (`buildGalaxyFieldMixture` does not
      // call `buildArmParticleCloud`).
      // Checked instead, the SAME four-part bar `readback:placeArmSpurCloud`
      // sets: (1) determinism; (2) count matches `deriveArmCloudCount`'s own
      // CPU budget math for the boot preset; (3) liveness — every record's
      // amplitude is finite and positive (buildArmParticleCloud, like
      // buildArmSpurParticleCloud, never zeroes an individual placed
      // sprite — no survival filter on this tier); (4) flux parity —
      // independent reconstruction of `cloudFlux * fluxWeight_i`, extended
      // one step past `readback:placeArmSpurCloud`'s own derivation with the
      // radial-tilt cancellation (`armClouds/utils/radialTilt.ts`) that
      // `placeArmCloud.wesl`'s flux weight divides back out.
      name: 'readback:placeArmCloud',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const first = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:placeArmCloud — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          const landed = await bridge.probe.requestArmCloudPlacementReadback();
          if (!landed) return null;
          return {
            count: landed.count,
            offset: landed.offset,
            flux: landed.flux,
            records: Array.from(landed.records),
            fluxWeight: Array.from(landed.fluxWeight),
            renormScale: landed.renormScale,
          };
        });
        if (!first) {
          throw new Error(
            "readback:placeArmCloud — requestArmCloudPlacementReadback() returned null at boot (no arm cloud reserved — expected one under the boot preset's default arms.cloud.enabled=true)",
          );
        }

        const second = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestArmCloudPlacementReadback();
          return landed ? Array.from(landed.records) : null;
        });
        if (!second) {
          throw new Error(
            'readback:placeArmCloud — second requestArmCloudPlacementReadback() returned null',
          );
        }

        // (1) Determinism — bit-identical, no tolerance: two dispatches at
        // the same seed are the SAME pure function of a stateless hash.
        if (first.records.length !== second.length) {
          throw new Error(
            `readback:placeArmCloud — length mismatch across two dispatches: ${first.records.length} vs ${second.length}`,
          );
        }
        let mismatchIndex = -1;
        for (let i = 0; i < first.records.length; i++) {
          if (first.records[i] !== second[i]) {
            mismatchIndex = i;
            break;
          }
        }
        if (mismatchIndex >= 0) {
          throw new Error(
            `readback:placeArmCloud — non-deterministic at float ${mismatchIndex}: ` +
              `${first.records[mismatchIndex]} vs ${second[mismatchIndex]} (expected bit-identical)`,
          );
        }
        console.error(
          `  readback:placeArmCloud two dispatches bit-identical (${first.count} records)`,
        );

        // (2) Count matches deriveArmCloudCount's own CPU budget math for
        // the boot preset (MILKY_WAY_GALAXY_PARAMS + the tool's own
        // DEFAULT_GALAXY_FIELD_TUNING, same pairing readback:placeArmSpurCloud
        // uses).
        const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const expectedCount = deriveArmCloudCount(geometry, DEFAULT_GALAXY_FIELD_TUNING);
        if (first.count !== expectedCount) {
          throw new Error(
            `readback:placeArmCloud — count ${first.count} does not match deriveArmCloudCount's own budget math (${expectedCount})`,
          );
        }
        console.error(`  readback:placeArmCloud count matches budget math (${first.count})`);

        // (2.5) The flux-weight-sum renorm — ringReduce.wesl's
        // csArmCloudFluxWeightSum output must match a CPU sum of the read-back
        // flux weights (a bare '1/weightSum', NOT
        // 'cloudFlux/weightSum' — placeArmCloud.wesl already bakes cloudFlux
        // into 'flux' itself, that file's own doc). Reads
        // `armCloudRenormBuffer` directly, same "validates the kernel, not
        // the consuming shader" caveat `readback:placeArmSpurCloud`'s own
        // (2.5) documents — (2.6) below closes that gap.
        const weightSum = first.fluxWeight.reduce((sum, w) => sum + w, 0);
        const expectedScale = weightSum > 0 ? 1 / weightSum : 0;
        const scaleAbsErr = Math.abs(first.renormScale - expectedScale);
        const scaleRelErr = scaleAbsErr / Math.max(Math.abs(expectedScale), 1e-12);
        if (scaleRelErr > 1e-4) {
          throw new Error(
            `readback:placeArmCloud — flux-weight-sum renorm scale mismatch: GPU ${first.renormScale} vs CPU recomputation ${expectedScale} (weightSum=${weightSum}, relErr=${scaleRelErr})`,
          );
        }
        console.error(
          `  readback:placeArmCloud flux-weight-sum renorm scale matches CPU recomputation (gpu=${first.renormScale}, cpu=${expectedScale}, weightSum=${weightSum})`,
        );

        // (2.6) The CONSUMING multiply — fieldSplat/renorm.wesl's
        // fieldRenormScale, its armCloudRenorm[0] branch — must actually run.
        // Same derivation and dead ends as
        // `readback:placeArmSpurCloud`'s own (2.6) — a whole-field-sum
        // comparison isn't clean (ridge-chain residual emission unrelated to
        // the renorm), and an ABSOLUTE prediction (even color-weighted) can't
        // reach `eye.w`/`debugView.w` (exposure/galaxyWeight) from the
        // probe's own vantage point. `requestArmCloudRenderedFluxSum`
        // isolates this reservation's own instance range through the REAL
        // `fieldSplatPipe`/`fieldSplatBG`; comparing a RATIO of two such
        // isolated measurements (driven by `arms.cloud.elongation`, NOT
        // `sizeScale` — see `readback:placeArmSpurCloud`'s own (2.6) for why
        // that knob has no discriminating power) cancels every per-frame/
        // per-record constant instead of trying to reconstruct them all.
        await setCutFloor(page, 0);
        const isolatedBefore = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestArmCloudRenderedFluxSum();
        });
        if (isolatedBefore === null) {
          throw new Error(
            'readback:placeArmCloud — requestArmCloudRenderedFluxSum() returned null at boot (expected the boot reservation to be live)',
          );
        }
        await page.evaluate(async (arms) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({
            arms: { ...arms, cloud: { ...arms.cloud, elongation: arms.cloud.elongation * 1.5 } },
          });
        }, DEFAULT_GALAXY_FIELD_TUNING.arms);
        await settleFrames(page, SETTLE_FRAMES);
        const isolatedAfter = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          return bridge!.probe.requestArmCloudRenderedFluxSum();
        });
        await page.evaluate(async (arms) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ arms });
        }, DEFAULT_GALAXY_FIELD_TUNING.arms);
        await setCutFloor(page, FIELD_CALIBRATION.render.cutFloor);

        if (isolatedAfter === null) {
          throw new Error(
            'readback:placeArmCloud — requestArmCloudRenderedFluxSum() returned null after the elongation change',
          );
        }
        if (!(Math.abs(isolatedBefore) > 1e-6)) {
          throw new Error(
            `readback:placeArmCloud — isolated rendered flux is ~0 before the elongation change (${isolatedBefore}); cannot observe an invariance response against a near-zero baseline`,
          );
        }
        const isolatedRatio = isolatedAfter / isolatedBefore;
        const isolatedRatioErr = Math.abs(isolatedRatio - 1);
        if (isolatedRatioErr > ARM_CLOUD_FIELD_INVARIANCE_TOLERANCE) {
          throw new Error(
            `readback:placeArmCloud — isolated rendered flux did not stay invariant under a cloud.elongation-only change: before=${isolatedBefore}, after=${isolatedAfter}, ` +
              `observed ratio=${isolatedRatio} (expected ~1), relErr=${isolatedRatioErr} — ` +
              "fieldSplat/renorm.wesl's fieldRenormScale may not be reading armCloudRenorm[0], reading the wrong buffer, or gating the wrong slot range",
          );
        }
        console.error(
          `  readback:placeArmCloud isolated rendered flux stays invariant under cloud.elongation (before=${isolatedBefore.toFixed(4)}, after=${isolatedAfter.toFixed(4)}, ratio=${isolatedRatio.toFixed(6)})`,
        );

        // (3) Liveness — every record's amplitude (lane 3 of every
        // FIELD_COMPONENT_FLOATS-wide record) is finite and strictly
        // positive. buildArmParticleCloud never zeroes an individual placed
        // sprite (no survival filter on this tier, same as the spur cloud) —
        // a zero or non-finite amplitude here means the weighted arm pick,
        // the rejection loop, or the flux-weight math is broken.
        let nonPositiveCount = 0;
        for (let i = 0; i < first.count; i++) {
          const amplitude = first.records[i * FIELD_COMPONENT_FLOATS + 3]!;
          if (!(Number.isFinite(amplitude) && amplitude > 0)) nonPositiveCount++;
        }
        if (nonPositiveCount > 0) {
          throw new Error(
            `readback:placeArmCloud — ${nonPositiveCount}/${first.count} records have a non-finite or non-positive amplitude (expected every reserved slot live, no survival filter on this tier)`,
          );
        }
        console.error(
          `  readback:placeArmCloud all ${first.count} records live (finite, positive amplitude)`,
        );

        // (4) Flux parity — independent reconstruction, not a self-consistency
        // tautology, extending readback:placeArmSpurCloud's own derivation
        // (this file's own doc for the base formula and its known gap: a
        // sigma-factor permutation that preserves their product would slip
        // through). `elongation`/`radialBias` read the SAME
        // DEFAULT_GALAXY_FIELD_TUNING.arms.cloud the boot page runs;
        // `radialBias` is clamped the same way createIsmMapPlaceArmCloud.ts's
        // own packer clamps it.
        const geometryForFlux = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const hLight = discLightScaleLength(geometryForFlux);
        const excessScaleRatio = DEFAULT_GALAXY_FIELD_TUNING.arms.excessScaleRatio;
        const elongation = DEFAULT_GALAXY_FIELD_TUNING.arms.cloud.elongation;
        const bias = Math.max(0, DEFAULT_GALAXY_FIELD_TUNING.arms.cloud.radialBias);
        const tiltRef = tiltReferenceRadius(geometryForFlux);
        // placeArmCloud.wesl's own SPRITE_POLE_RATIO — mirrored, no parity
        // test (same treatment placeArmSpurCloud.wesl's own copy gets — the
        // shader has no TS twin to test it against).
        const SPRITE_POLE_RATIO = 0.6;
        const TAU_ROOT3_TS = (2 * Math.PI) ** 1.5;

        let measuredRawFlux = 0;
        let expectedRawFlux = 0;
        for (let i = 0; i < first.count; i++) {
          const o = i * FIELD_COMPONENT_FLOATS;
          const xx = first.records[o + 0]!;
          const yy = first.records[o + 1]!;
          const zz = first.records[o + 2]!;
          const amplitude = first.records[o + 3]!;
          const xy = first.records[o + 4]!;
          const xz = first.records[o + 5]!;
          const yz = first.records[o + 6]!;
          const cx = first.records[o + 12]!;
          const cz = first.records[o + 14]!;
          const det =
            xx * (yy * zz - yz * yz) - xy * (xy * zz - yz * xz) + xz * (xy * yz - yy * xz);
          if (!(det > 0)) {
            throw new Error(`readback:placeArmCloud — record ${i} has non-positive det(invCov)`);
          }
          measuredRawFlux += (amplitude * TAU_ROOT3_TS) / Math.sqrt(det);

          const sigProduct = 1 / Math.sqrt(det);
          const spriteRadius = Math.cbrt(sigProduct / (elongation * SPRITE_POLE_RATIO));
          const placedRadius = Math.hypot(cx, cz);
          const shape = armExcessSurfaceShape(
            placedRadius,
            geometryForFlux,
            hLight,
            excessScaleRatio,
          );
          const tilt = radialTilt(placedRadius, tiltRef, bias);
          expectedRawFlux += (first.flux * spriteRadius * spriteRadius * shape) / tilt;
        }
        const fluxRelError = Math.abs(measuredRawFlux / expectedRawFlux - 1);
        if (!(fluxRelError < ARM_CLOUD_FLUX_TOLERANCE)) {
          throw new Error(
            `readback:placeArmCloud — flux parity failed: measured ${measuredRawFlux} vs expected ${expectedRawFlux} (relative error ${fluxRelError}, tolerance ${ARM_CLOUD_FLUX_TOLERANCE})`,
          );
        }
        console.error(
          `  readback:placeArmCloud flux parity: measured=${measuredRawFlux.toFixed(4)} expected=${expectedRawFlux.toFixed(4)} (relative error ${fluxRelError.toExponential(3)})`,
        );
      },
    },
    {
      // The arm-cloud twin of `readback:placeArmSpurCloud (survives dust-only
      // tuning change)` — same "`upload:field` zeroes the range, `place:arm`
      // must refill it" edge, over the arm-cloud reservation.
      name: 'readback:placeArmCloud (survives dust-only tuning change)',
      run: async (page) => {
        const before = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const reservation = bridge!.probe.armCloudReservation;
          if (!reservation || reservation.count <= 0) return null;
          const records = await bridge!.probe.peekRecords(
            'field',
            reservation.offset,
            reservation.count,
          );
          return Array.from(records);
        });
        if (!before) {
          throw new Error(
            'readback:placeArmCloud (survives dust-only tuning change) — armCloudReservation is empty before the dust patch (nothing for peekRecords to read)',
          );
        }
        let beforeLive = 0;
        for (let i = 0; i < before.length / FIELD_COMPONENT_FLOATS; i++) {
          if (before[i * FIELD_COMPONENT_FLOATS + 3]! > 0) beforeLive++;
        }
        if (beforeLive === 0) {
          throw new Error(
            'readback:placeArmCloud (survives dust-only tuning change) — every record already reads amplitude 0 BEFORE the dust-only patch; this step cannot tell a vanish from a pre-existing empty buffer',
          );
        }

        // A dust-only patch: touches `fieldTuning.dust` alone, which moves
        // `dustBudget` and so `fieldPack`, leaving `centralField` put.
        await page.evaluate(async (dust) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ dust: { ...dust, tau: dust.tau * 1.01 } });
        }, DEFAULT_GALAXY_FIELD_TUNING.dust);
        await settleFrames(page, SETTLE_FRAMES);

        const after = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const reservation = bridge!.probe.armCloudReservation;
          if (!reservation || reservation.count <= 0) return null;
          const records = await bridge!.probe.peekRecords(
            'field',
            reservation.offset,
            reservation.count,
          );
          return Array.from(records);
        });
        if (!after) {
          throw new Error(
            'readback:placeArmCloud (survives dust-only tuning change) — armCloudReservation is empty after the dust patch (nothing for peekRecords to read)',
          );
        }
        let afterLive = 0;
        for (let i = 0; i < after.length / FIELD_COMPONENT_FLOATS; i++) {
          if (after[i * FIELD_COMPONENT_FLOATS + 3]! > 0) afterLive++;
        }
        if (afterLive === 0) {
          throw new Error(
            `readback:placeArmCloud (survives dust-only tuning change) — VANISHED: ${beforeLive}/${before.length / FIELD_COMPONENT_FLOATS} records were live before a dust-only setFieldTuning patch, 0 after — upload:field zeroed the arm-cloud range and the place:arm stage row never re-ran to refill it`,
          );
        }
        console.error(
          `  readback:placeArmCloud survives a dust-only tuning change (${beforeLive} live before, ${afterLive} live after)`,
        );
      },
    },
    {
      // The dust twin, with the trigger mirrored: an arms/disc-only drag moves
      // `centralField` and so `fieldPack`, re-zeroing the dust tail even
      // though no dust knob moved, so `place:dust` must re-run off
      // `upload:field`'s token. `probe.peekRecords` reads off
      // `probe.fieldCounts.dust` — dust has no reservation object, its offset
      // is always `fieldCounts.emission`.
      name: 'readback:placeDust (survives arms-only tuning change)',
      run: async (page) => {
        const before = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const counts = bridge!.probe.fieldCounts;
          if (counts.dust <= 0) return null;
          const records = await bridge!.probe.peekRecords('field', counts.emission, counts.dust);
          return Array.from(records);
        });
        if (!before) {
          throw new Error(
            'readback:placeDust (survives arms-only tuning change) — fieldCounts.dust is 0 before the arms patch (nothing for peekRecords to read)',
          );
        }
        let beforeLive = 0;
        for (let i = 0; i < before.length / FIELD_COMPONENT_FLOATS; i++) {
          if (before[i * FIELD_COMPONENT_FLOATS + 3]! > 0) beforeLive++;
        }
        if (beforeLive === 0) {
          throw new Error(
            'readback:placeDust (survives arms-only tuning change) — every record already reads amplitude 0 BEFORE the arms-only patch; this step cannot tell a vanish from a pre-existing empty buffer',
          );
        }

        // An arms-only patch: a NEW `arms` object (reference inequality is
        // what `centralField`'s key tests) with `contrast` nudged rather than
        // `widthScale` — `widthScale` also enters `centralHii`'s key, which
        // this step has no need to exercise; `dust` stays untouched.
        await page.evaluate(async (arms) => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          bridge!.setFieldTuning({ arms: { ...arms, contrast: arms.contrast * 1.01 } });
        }, DEFAULT_GALAXY_FIELD_TUNING.arms);
        await settleFrames(page, SETTLE_FRAMES);

        const after = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const counts = bridge!.probe.fieldCounts;
          if (counts.dust <= 0) return null;
          const records = await bridge!.probe.peekRecords('field', counts.emission, counts.dust);
          return Array.from(records);
        });
        if (!after) {
          throw new Error(
            'readback:placeDust (survives arms-only tuning change) — fieldCounts.dust is 0 after the arms patch (nothing for peekRecords to read)',
          );
        }
        let afterLive = 0;
        for (let i = 0; i < after.length / FIELD_COMPONENT_FLOATS; i++) {
          if (after[i * FIELD_COMPONENT_FLOATS + 3]! > 0) afterLive++;
        }
        if (afterLive === 0) {
          throw new Error(
            `readback:placeDust (survives arms-only tuning change) — VANISHED: ${beforeLive}/${before.length / FIELD_COMPONENT_FLOATS} records were live before an arms-only setFieldTuning patch, 0 after — upload:field zeroed the dust range and the place:dust stage row never re-ran to refill it`,
          );
        }
        console.error(
          `  readback:placeDust survives an arms-only tuning change (${beforeLive} live before, ${afterLive} live after)`,
        );
      },
    },
    {
      // A numeric-validation exception — `placeDigVeil.wesl` has no non-GPU
      // path to check its output against (`buildDigVeil` does not run for
      // the central galaxy).
      // Checked instead: (1) determinism; (2) count matches
      // `computeDigVeilBudget`'s own CPU budget math for the boot preset,
      // fed `shellFluxSum`/`recentEventCount` off a FRESH
      // `buildHiiShellsAndYoungWithSegments` run (the SAME two values the
      // renderer's `digBudget` node reads off `centralHii`); (3)
      // liveness — `buildDigVeil`'s own loop never zeroes an individual
      // child (no survival filter on this tier, matching placeArmSpurCloud/
      // placeArmCloud's own liveness bar, not placeDust's partial-survival
      // one); (4) sigma-distribution parity, NOT flux parity — DIG's own
      // CPU brightness law is position-independent (see step (4)'s own
      // inline doc: a flux check here would be tautological,
      // unlike the arm/spur tiers' genuinely radius-dependent one), so the
      // one thing left to pin independently is the sigma DRAW itself —
      // recovered from `det(invCov)`, checked against `[sigmaMin, sigmaMax]`
      // per record plus the draw's own mean/min/max statistics.
      name: 'readback:placeDigVeil',
      run: async (page) => {
        await settleFrames(page, SETTLE_FRAMES);
        const first = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          if (!bridge) {
            throw new Error(
              'readback:placeDigVeil — no __probeEngine — the probeReadback gate never installed it',
            );
          }
          const landed = await bridge.probe.requestDigVeilPlacementReadback();
          if (!landed) return null;
          return {
            count: landed.count,
            offset: landed.offset,
            amplitudeBase: landed.amplitudeBase,
            records: Array.from(landed.records),
          };
        });
        if (!first) {
          throw new Error(
            "readback:placeDigVeil — requestDigVeilPlacementReadback() returned null at boot (no DIG veil reserved — expected one under the boot preset's default hii.dig.fraction=0.35)",
          );
        }

        const second = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const landed = await bridge!.probe.requestDigVeilPlacementReadback();
          return landed ? Array.from(landed.records) : null;
        });
        if (!second) {
          throw new Error(
            'readback:placeDigVeil — second requestDigVeilPlacementReadback() returned null',
          );
        }

        // (1) Determinism — bit-identical, no tolerance.
        if (first.records.length !== second.length) {
          throw new Error(
            `readback:placeDigVeil — length mismatch across two dispatches: ${first.records.length} vs ${second.length}`,
          );
        }
        let mismatchIndex = -1;
        for (let i = 0; i < first.records.length; i++) {
          if (first.records[i] !== second[i]) {
            mismatchIndex = i;
            break;
          }
        }
        if (mismatchIndex >= 0) {
          throw new Error(
            `readback:placeDigVeil — non-deterministic at float ${mismatchIndex}: ` +
              `${first.records[mismatchIndex]} vs ${second[mismatchIndex]} (expected bit-identical)`,
          );
        }
        console.error(
          `  readback:placeDigVeil two dispatches bit-identical (${first.count} records)`,
        );

        // (2) Count matches computeDigVeilBudget's own CPU budget math for
        // the boot preset, fed the SAME shellFluxSum/recentEventCount the
        // production model captures off buildHiiShellsAndYoungWithSegments.
        const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
        const shellsAndYoung = buildHiiShellsAndYoungWithSegments(
          geometry,
          DEFAULT_GALAXY_FIELD_TUNING,
          DEFAULT_GALAXY_FIELD_TUNING.starFormation,
          geometry.seed,
        );
        const expectedBudget = computeDigVeilBudget(
          geometry,
          DEFAULT_GALAXY_FIELD_TUNING,
          shellsAndYoung.shellFluxSum,
          shellsAndYoung.recentEventCount,
        );
        if (!expectedBudget) {
          throw new Error(
            'readback:placeDigVeil — CPU computeDigVeilBudget returned null for the boot preset',
          );
        }
        if (first.count !== expectedBudget.count) {
          throw new Error(
            `readback:placeDigVeil — count ${first.count} does not match computeDigVeilBudget's own budget math (${expectedBudget.count})`,
          );
        }
        console.error(`  readback:placeDigVeil count matches budget math (${first.count})`);

        // (3) Liveness — buildDigVeil's own loop never zeroes an individual
        // child (no survival filter, unlike dust's map-density path); a
        // zero or non-finite amplitude here means the CDF sample, the
        // scatter, or the sigma draw is broken, not a legitimate cavity.
        let nonPositiveCount = 0;
        for (let i = 0; i < first.count; i++) {
          const amplitude = first.records[i * FIELD_COMPONENT_FLOATS + 3]!;
          if (!(Number.isFinite(amplitude) && amplitude > 0)) nonPositiveCount++;
        }
        if (nonPositiveCount > 0) {
          throw new Error(
            `readback:placeDigVeil — ${nonPositiveCount}/${first.count} records have a non-finite or non-positive amplitude (expected every reserved slot live, no survival filter on this tier)`,
          );
        }
        console.error(
          `  readback:placeDigVeil all ${first.count} records live (finite, positive amplitude)`,
        );

        // (4) Sigma-distribution parity — NOT a flux check. DIG's own CPU
        // brightness law (`amplitude = digAmplitudeBase / (TAU_ROOT3 *
        // sigma^3)`, buildDigVeil.ts) is position-INDEPENDENT: unlike the
        // arm/spur tiers' `armExcessSurfaceShape(placedRadius, ...)`, no
        // quantity derived from a record's OWN amplitude+invCov can ever be
        // an independent check of its PLACEMENT — substituting the shader's
        // own `amplitude`/`invCovDiagonal` definitions (both functions of
        // the SAME local `sigma`) shows `amplitude * TAU_ROOT3 * sigma^3 ==
        // amplitudeBase` holds identically for every possible `sigma`, so a
        // flux-parity check here would be tautological (a wrong RNG slot or
        // a sigma draw from the wrong range
        // would pass it silently). What CAN be checked independently is the
        // SIGMA DRAW ITSELF: `sigma = sigmaMin + (sigmaMax - sigmaMin) *
        // genRand(...)`, uniform over a KNOWN range
        // `computeDigVeilBudget` already derived (`expectedBudget.sigmaMin/
        // sigmaMax`) — recovered from `det(invCovDiagonal, invCovOffDiagonal)`
        // (isotropic: xx≈yy≈zz, off-diagonal≈0, checked directly — a bug
        // that only fills the diagonal's x-lane shows up here), NEVER from
        // `amplitude` or `boundRadius`. A hard per-record bound catches a
        // wrong-slot/wrong-scale draw (any OTHER slot in this shader feeds
        // an angle, an offset scaled by `complexSpread`, or a coherence
        // rotation — different units, essentially certain to land outside
        // `[sigmaMin, sigmaMax]` if misread); the mean/min/max statistics
        // catch a subtler bug that stays in-range but narrows/shifts the
        // distribution (e.g. a halved range, a min/max swap). This cannot
        // catch a wrong PLACEMENT radius/angle — DIG's flat brightness law
        // gives no independent signal for that.
        const digSigmaMin = expectedBudget.sigmaMin;
        const digSigmaMax = expectedBudget.sigmaMax;
        const digSigmaRange = digSigmaMax - digSigmaMin;
        const perRecordEps = digSigmaRange * 1e-3;
        let isotropyFailures = 0;
        let outOfRangeCount = 0;
        let sigmaSum = 0;
        let sigmaMinObserved = Infinity;
        let sigmaMaxObserved = -Infinity;
        for (let i = 0; i < first.count; i++) {
          const o = i * FIELD_COMPONENT_FLOATS;
          const xx = first.records[o + 0]!;
          const yy = first.records[o + 1]!;
          const zz = first.records[o + 2]!;
          const xy = first.records[o + 4]!;
          const xz = first.records[o + 5]!;
          const yz = first.records[o + 6]!;
          if (
            Math.abs(xx - yy) > 1e-4 * xx ||
            Math.abs(xx - zz) > 1e-4 * xx ||
            Math.abs(xy) > 1e-6 ||
            Math.abs(xz) > 1e-6 ||
            Math.abs(yz) > 1e-6
          ) {
            isotropyFailures++;
          }
          const det =
            xx * (yy * zz - yz * yz) - xy * (xy * zz - yz * xz) + xz * (xy * yz - yy * xz);
          if (!(det > 0)) {
            throw new Error(`readback:placeDigVeil — record ${i} has non-positive det(invCov)`);
          }
          // det(invCov) = (1/sigma^2)^3 for an isotropic blob, so
          // sigma = cbrt(1/sqrt(det)) — the SAME reduction
          // readback:placeArmSpurCloud's own `sigProduct` uses, cubed once
          // more since all three of DIG's sigmas are equal (no elongation/
          // pole-ratio division needed).
          const sigma = Math.cbrt(1 / Math.sqrt(det));
          if (sigma < digSigmaMin - perRecordEps || sigma > digSigmaMax + perRecordEps) {
            outOfRangeCount++;
          }
          sigmaSum += sigma;
          if (sigma < sigmaMinObserved) sigmaMinObserved = sigma;
          if (sigma > sigmaMaxObserved) sigmaMaxObserved = sigma;
        }
        if (isotropyFailures > 0) {
          throw new Error(
            `readback:placeDigVeil — ${isotropyFailures}/${first.count} records are not isotropic (expected invCovDiagonal.x == .y == .z, invCovOffDiagonal == 0 — DIG's blobs are isotropic Gaussians)`,
          );
        }
        if (outOfRangeCount > 0) {
          throw new Error(
            `readback:placeDigVeil — ${outOfRangeCount}/${first.count} records have a sigma (recovered from det(invCov)) outside [${digSigmaMin}, ${digSigmaMax}] (dig.sigmaMin/sigmaMax's own draw range) — wrong RNG slot or a mis-scaled draw`,
          );
        }
        console.error(
          `  readback:placeDigVeil all ${first.count} records' recovered sigma inside [${digSigmaMin.toFixed(6)}, ${digSigmaMax.toFixed(6)}]`,
        );

        // Statistical shape of the draw: mean within a few standard errors
        // of a Uniform(sigmaMin, sigmaMax) mean (stderr = range/sqrt(12n)),
        // min/max within a generous fraction of the range from the two
        // bounds (order-statistic distance from a bound is ~range/(n+1),
        // far tighter than the margin below — this only trips on a real
        // narrowing/shift, not sampling noise).
        const sigmaMean = sigmaSum / first.count;
        const expectedMean = (digSigmaMin + digSigmaMax) / 2;
        const meanStdErr = digSigmaRange / Math.sqrt(12 * first.count);
        const meanTolerance = 6 * meanStdErr;
        if (Math.abs(sigmaMean - expectedMean) > meanTolerance) {
          throw new Error(
            `readback:placeDigVeil — sigma mean ${sigmaMean} is ${Math.abs(sigmaMean - expectedMean)} away from the expected Uniform(sigmaMin, sigmaMax) mean ${expectedMean} (tolerance ${meanTolerance}, 6 std errors over ${first.count} samples) — distribution looks narrowed or shifted`,
          );
        }
        const spreadMargin = digSigmaRange * 0.05;
        if (sigmaMinObserved > digSigmaMin + spreadMargin) {
          throw new Error(
            `readback:placeDigVeil — observed sigma min ${sigmaMinObserved} never gets within ${spreadMargin} of sigmaMin ${digSigmaMin} across ${first.count} samples — the draw's own lower end looks unreachable`,
          );
        }
        if (sigmaMaxObserved < digSigmaMax - spreadMargin) {
          throw new Error(
            `readback:placeDigVeil — observed sigma max ${sigmaMaxObserved} never gets within ${spreadMargin} of sigmaMax ${digSigmaMax} across ${first.count} samples — the draw's own upper end looks unreachable`,
          );
        }
        console.error(
          `  readback:placeDigVeil sigma distribution: mean=${sigmaMean.toFixed(6)} (expected ${expectedMean.toFixed(6)}, tolerance ${meanTolerance.toExponential(2)}), observed range=[${sigmaMinObserved.toFixed(6)}, ${sigmaMaxObserved.toFixed(6)}]`,
        );
      },
    },
    {
      // The DIG twin of the arm/spur-cloud "survives an unrelated tuning
      // change" regression. DIG's reservation rides `hiiComps`, which only
      // `upload:hii` writes; the trigger that reaches that row with no DIG
      // input moving is `setExtras` — `extraHiiMixtures` moves `hiiPack`
      // while `digBudget` stays put, so `place:dig` must re-run off the
      // upstream movers rather than off anything of DIG's own.
      name: 'readback:placeDigVeil (survives an extras-only change)',
      run: async (page) => {
        const before = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const dig = bridge!.probe.hiiSegments.find((segment) => segment.label === 'hii:dig');
          if (!dig || dig.count <= 0) return null;
          const records = await bridge!.probe.peekRecords('hii', dig.first, dig.count);
          return Array.from(records);
        });
        if (!before) {
          throw new Error(
            "readback:placeDigVeil (survives an extras-only change) — hiiSegments' 'hii:dig' entry is empty before the extras patch (nothing for peekRecords to read)",
          );
        }
        let beforeLive = 0;
        for (let i = 0; i < before.length / FIELD_COMPONENT_FLOATS; i++) {
          if (before[i * FIELD_COMPONENT_FLOATS + 3]! > 0) beforeLive++;
        }
        if (beforeLive === 0) {
          throw new Error(
            'readback:placeDigVeil (survives an extras-only change) — every record already reads amplitude 0 BEFORE the extras patch; this step cannot tell a vanish from a pre-existing empty buffer',
          );
        }

        await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          await bridge!.setExtras([]);
        });
        await settleFrames(page, SETTLE_FRAMES);

        const after = await page.evaluate(async () => {
          const bridge = (globalThis as unknown as { __probeEngine?: GalaxyEngineHandle })
            .__probeEngine;
          const dig = bridge!.probe.hiiSegments.find((segment) => segment.label === 'hii:dig');
          if (!dig || dig.count <= 0) return null;
          const records = await bridge!.probe.peekRecords('hii', dig.first, dig.count);
          return Array.from(records);
        });
        if (!after) {
          throw new Error(
            "readback:placeDigVeil (survives an extras-only change) — hiiSegments' 'hii:dig' entry is empty after the extras patch (nothing for peekRecords to read)",
          );
        }
        let afterLive = 0;
        for (let i = 0; i < after.length / FIELD_COMPONENT_FLOATS; i++) {
          if (after[i * FIELD_COMPONENT_FLOATS + 3]! > 0) afterLive++;
        }
        if (afterLive === 0) {
          throw new Error(
            `readback:placeDigVeil (survives an extras-only change) — VANISHED: ${beforeLive}/${before.length / FIELD_COMPONENT_FLOATS} records were live before an extras-only setExtras([]) patch, 0 after — upload:hii zeroed the DIG range and the place:dig stage row never re-ran to refill it`,
          );
        }
        console.error(
          `  readback:placeDigVeil survives an extras-only change (${beforeLive} live before, ${afterLive} live after)`,
        );
      },
    },
    {
      name: 'pill:analytic-model',
      run: async (page) => {
        const pill = page.getByRole('checkbox', { name: 'Toggle analytic model' });
        await pill.uncheck();
        await settleFrames(page, SETTLE_FRAMES);
        await pill.check();
      },
    },
    {
      // LEGACY MODEL's own header pill toggles `render.spriteField`, same
      // treatment as `pill:analytic-model` above (its sibling header pill on
      // the other group).
      name: 'pill:legacy-model',
      run: async (page) => {
        const pill = page.getByRole('checkbox', { name: 'Toggle legacy model' });
        await pill.check();
        await settleFrames(page, SETTLE_FRAMES);
        await pill.uncheck();
      },
    },
    {
      name: 'section:debug-views',
      run: async (page) => {
        await page.getByRole('button', { name: 'DEBUG VIEWS' }).click();
        await page.getByRole('slider', { name: 'Dust view', exact: true }).waitFor();
      },
    },
  ];

  for (const label of debugViews) {
    steps.push({
      name: `debug-view:${label}`,
      run: async (page) => {
        await pressSlider(page, label, ['End']);
        await settleFrames(page, SETTLE_FRAMES);
        await pressSlider(page, label, ['Home']);
      },
    });
  }

  steps.push(
    {
      name: 'param-nudge:arm-width',
      // 'Arm width' lives under LEGACY MODEL, which boots FOLDED
      // (defaultUiState.ts) — this step runs ahead of the section sweep, so
      // it opens the group itself rather than assuming boot-open state.
      run: async (page) => {
        const legacy = page.getByRole('button', { name: 'LEGACY MODEL', exact: true });
        if ((await legacy.getAttribute('aria-expanded')) !== 'true') {
          await legacy.click();
        }
        await pressSlider(page, 'Arm width', ['ArrowRight', 'ArrowRight', 'ArrowLeft']);
      },
    },
    // Ahead of `regenerate:randomize` on purpose: the Hubble category decides
    // which sections exist at all (no SPIRAL ARMS on an elliptical), so a
    // randomized type would make the coverage count differ run to run.
    sweepSections(sections),
    {
      // The one surface with no React between the event and the engine —
      // orbit and zoom run through createOrbitCameraInput's own listeners,
      // and the apparent-size LOD gate keys off what they produce.
      name: 'camera:orbit-zoom',
      run: async (page) => {
        const box = await page.locator('canvas').boundingBox();
        if (box === null) throw new Error('canvas has no box — the viewport never laid out');
        const x = box.x + box.width * 0.25;
        const y = box.y + box.height * 0.5;
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (const dx of [40, 80, 120]) {
          await page.mouse.move(x + dx, y + dx * 0.5);
          await settleFrames(page, NUDGE_FRAMES);
        }
        await page.mouse.up();
        await page.mouse.wheel(0, -240);
        await settleFrames(page, SETTLE_FRAMES);
        await page.mouse.wheel(0, 240);
      },
    },
    {
      // Every divisor drag reallocates its target and orphans the bind groups
      // built against the old texture — the exact damage class this exists for.
      name: 'target-divisors',
      run: async (page) => {
        for (const label of ['Field target divisor', 'Dust divisor', 'Extras divisor']) {
          await pressSlider(page, label, ['ArrowRight']);
          await settleFrames(page, SETTLE_FRAMES);
          await pressSlider(page, label, ['ArrowLeft']);
          await settleFrames(page, SETTLE_FRAMES);
        }
      },
    },
    {
      name: 'regenerate:randomize',
      run: (page) => page.getByRole('button', { name: 'Randomize', exact: true }).click(),
    },
    {
      name: 'extras:enable-regenerate-disable',
      run: async (page) => {
        const toggle = page.getByRole('checkbox', { name: /Background galaxies/ });
        await toggle.check();
        await settleFrames(page, SETTLE_FRAMES);
        await page.getByRole('button', { name: /Regenerate distant galaxies/ }).click();
        await settleFrames(page, SETTLE_FRAMES);
        await toggle.uncheck();
      },
    },
    {
      // The panel's only other mount/unmount boundary. Auto-fit is left
      // alone deliberately: it is a multi-second hill-climb, and a probe step
      // that can time out on a slow machine teaches everyone to ignore it.
      name: 'compare:panel',
      run: async (page) => {
        await page.getByRole('button', { name: /Compare vs\. real/ }).click();
        await settleFrames(page, SETTLE_FRAMES);
        await page.getByRole('button', { name: /Load preset/ }).click();
        await settleFrames(page, SETTLE_FRAMES);
        await page.getByRole('button', { name: 'Match view' }).click();
        await settleFrames(page, SETTLE_FRAMES);
        await page.getByRole('button', { name: /Hide reference/ }).click();
      },
    },
    {
      // Canvas resize rebuilds every size-following target at once.
      name: 'resize',
      run: async (page) => {
        await page.setViewportSize({ width: 900, height: 620 });
        await settleFrames(page, SETTLE_FRAMES);
        await page.setViewportSize(VIEWPORT);
      },
    },
  );
  return steps;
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
  const sections: SectionRow[] = [];
  // Fatal, not cosmetic: the adapter record and the error record come from the
  // SAME init script, so a missing adapter line is how a silently uninstalled
  // hook announces itself instead of reporting a serene zero errors.
  let noAdapter = true;
  let adapterLine = 'NONE RECORDED — the probe hook never saw requestAdapter resolve';

  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    await installGpuProbe(page);
    // The tool's index.html declares no favicon, so Chromium asks for one and
    // logs a 404. Answered here rather than filtered out of the report: an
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

    const queue = [...buildSteps(url, sections)];
    while (queue.length > 0) {
      const step = queue.shift();
      if (step === undefined) break;
      let ran = true;
      try {
        const discovered = await step.run(page);
        if (discovered) queue.unshift(...discovered);
        await settleFrames(page, SETTLE_FRAMES);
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

  console.log('\ngalaxy-renderer GPU error probe');
  console.log(`  url:     ${url}`);
  console.log(`  adapter: ${adapterLine}`);

  // Coverage, spelled out: a probe that quietly exercises less than the reader
  // assumes is the defect this sweep exists to fix, so the count and the
  // sections it could do nothing with are part of the verdict, not a footnote.
  const noSlider = sections.filter((section) => section.sliders === 0);
  const unreached = sections.filter((section) => section.sliders === null);
  const nudges = sections.reduce((sum, section) => sum + (section.sliders ?? 0), 0);
  const names = (rows: readonly SectionRow[]): string => rows.map((row) => row.title).join(', ');
  console.log(
    `  sections: ${sections.length} found, ${sections.length - unreached.length} expanded, ` +
      `${nudges} slider(s) nudged`,
  );
  if (noSlider.length > 0) console.log(`  no drivable slider: ${names(noSlider)}`);
  if (unreached.length > 0) console.log(`  never reached: ${names(unreached)}`);

  const fatal =
    noAdapter ||
    sections.length === 0 ||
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
          `${failedSteps.length} unrunnable step(s)${noAdapter ? ', NO ADAPTER' : ''}` +
          `${sections.length === 0 ? ', NO SECTIONS FOUND' : ''}`
      : `\nPASS — no GPU, page or console errors (${consoleWarnings.length} warning(s))`,
  );
  if (fatal) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
