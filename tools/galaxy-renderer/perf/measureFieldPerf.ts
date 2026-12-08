/**
 * measureFieldPerf — wall-clock ms per frame of the galaxy workbench's Milky Way
 * field at fixed poses, and what each tier costs (the drop when its target is
 * knocked out). Usage: tools/galaxy-renderer/README.md.
 *
 * Wall clock, not GPU timestamps: those are ordinal on a tiled GPU. Every run is
 * the workbench's default render settings plus one patch, so no run inherits
 * the one before it. 'all' runs first and last per pose; a gap over
 * WARN_DRIFT_MS means the machine moved under the measurement.
 */
import type { Browser, Page } from '@playwright/test';
import { launchChromium } from '../../utils/browser/launchChromium';
import { argValue } from '../../utils/cli/argValue';
import { DEV_PORTS } from '../../utils/io/devPorts';
import { median } from '../../utils/perf/median';
import type { RenderSettings } from '../@types/engine/RenderSettings';
import type { ViewPose } from '../@types/engine/ViewPose';
import type { FieldPerfGpuCalls } from '../@types/perf/FieldPerfGpuCalls';
import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';
import type { FieldPerfRow } from '../@types/perf/FieldPerfRow';
import type { FieldPerfTier } from '../@types/perf/FieldPerfTier';
import { DEFAULT_RENDER_SETTINGS } from '../src/data/defaultRenderSettings';
import { FIELD_PERF_KNOCKOUTS } from './fieldPerfKnockouts';
import { FIELD_PERF_POSES } from './fieldPerfPoses';
import { FRAME_MS_PAGE_FUNCTION } from './frameMsPageFunction';
import { GPU_CALLS_PAGE_FUNCTION } from './gpuCallsPageFunction';
import { GPU_COUNT_INIT_SCRIPT } from './gpuCountInitScript';
import { fieldPerfGpuCallTable } from './utils/fieldPerfGpuCallTable';
import { fieldPerfTimingTable } from './utils/fieldPerfTimingTable';

/** Pixel area sets the fill cost, so every run shares one backing size. */
const VIEWPORT = { width: 1400, height: 900 };
const DEVICE_SCALE_FACTOR = 2;
const ENGINE_TIMEOUT_MS = 60_000;
/** The engine handle appears when generation is submitted; its readbacks land later. */
const BOOT_SETTLE_MS = 4000;
const WARN_DRIFT_MS = 0.3;
const FIELD_OFF: Partial<RenderSettings> = { analyticField: false };

function selectPoses(only: string | undefined): readonly FieldPerfPose[] {
  const poses = FIELD_PERF_POSES.filter(({ name }) => only === undefined || name === only);
  if (poses.length === 0) {
    const known = FIELD_PERF_POSES.map(({ name }) => name).join(', ');
    throw new Error(`unknown --pose ${only}; known: ${known}`);
  }
  return poses;
}

async function openWorkbench(browser: Browser, url: string): Promise<Page> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.error('pageerror', error.message));
  await page.addInitScript(GPU_COUNT_INIT_SCRIPT);
  // `?probeReadback` is what puts the engine on `window.__probeEngine` (Viewport.tsx).
  await page.goto(`${url}/?probeReadback`);
  await page.waitForFunction('window.__probeEngine != null', null, { timeout: ENGINE_TIMEOUT_MS });
  await page.waitForTimeout(BOOT_SETTLE_MS);
  return page;
}

/** Page code travels as source text: tsx injects `__name` into serialised functions, which the page lacks. */
function callInPage<Result>(page: Page, pageFunction: string, args: object): Promise<Result> {
  return page.evaluate<Result>(`(${pageFunction})(${JSON.stringify(args)})`);
}

async function frameMs(
  page: Page,
  pose: ViewPose,
  patch: Partial<RenderSettings>,
): Promise<number> {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...patch };
  return median(await callInPage<number[]>(page, FRAME_MS_PAGE_FUNCTION, { pose, render }));
}

async function measureRow(page: Page, { name, pose }: FieldPerfPose): Promise<FieldPerfRow> {
  const total = await frameMs(page, pose, {});
  const drops = {} as Record<FieldPerfTier, number>;
  for (const [tier, patch] of Object.entries(FIELD_PERF_KNOCKOUTS)) {
    drops[tier as FieldPerfTier] = total - (await frameMs(page, pose, patch));
  }
  const fieldOff = await frameMs(page, pose, FIELD_OFF);
  const totalLast = await frameMs(page, pose, {});
  const counts = await callInPage<FieldPerfGpuCalls>(page, GPU_CALLS_PAGE_FUNCTION, {
    pose,
    render: DEFAULT_RENDER_SETTINGS,
  });
  return { pose: name, total, drops, fieldOff, totalLast, counts };
}

function warnOnDrift({ pose, total, totalLast }: FieldPerfRow): void {
  if (Math.abs(total - totalLast) <= WARN_DRIFT_MS) return;
  console.error(
    `warning: ${pose} drifted ${total.toFixed(2)} -> ${totalLast.toFixed(2)} ms between first and last 'all'`,
  );
}

const url = argValue(process.argv, '--url') ?? `http://localhost:${DEV_PORTS.galaxyRenderer}`;
const poses = selectPoses(argValue(process.argv, '--pose'));
const browser = await launchChromium();
try {
  const page = await openWorkbench(browser, url);
  const rows: FieldPerfRow[] = [];
  for (const pose of poses) {
    const row = await measureRow(page, pose);
    warnOnDrift(row);
    rows.push(row);
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2));
  else {
    console.table(fieldPerfTimingTable(rows));
    console.table(fieldPerfGpuCallTable(rows));
  }
} finally {
  await browser.close();
}
