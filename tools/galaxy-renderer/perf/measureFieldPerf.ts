/**
 * measureFieldPerf — wall-clock ms per frame of the galaxy workbench's Milky Way
 * field at fixed poses, and what each tier costs (the drop when its target goes
 * to divisor 64).
 *
 *   npm run galaxy-renderer:perf -- --url http://localhost:5400 [--pose in-disc,core] [--json]
 *     [--mode cache]         the direction cache's costs instead of the tier knock-outs
 *     [--diff --out <dir>]   its acceptance diff, cache off against on (adds two seam poses)
 *     [--tolerance <units>]  the cache's eye tolerance for those two, generator units
 *
 * Wall clock, not GPU timestamps: those are ordinal on a tiled GPU (see the
 * README). A frame is (41 steps + one readback) minus (1 step + readback), over
 * 40, so the readback that forces the GPU to finish is not counted. 'all' runs
 * first and last per pose; a gap over WARN_DRIFT_MS means the machine moved
 * under the measurement (thermals, another GPU client).
 */
import { mkdirSync } from 'node:fs';

import { launchChromium } from '../../utils/browser/launchChromium';
import { argValue } from '../../utils/cli/argValue';
import type { FieldPerfRow } from '../@types/perf/FieldPerfRow';
import type { FieldCacheDiffRow } from '../@types/perf/FieldCacheDiffRow';
import type { FieldCachePerfRow } from '../@types/perf/FieldCachePerfRow';
import { diffFieldCache } from './diffFieldCache';
import { FIELD_CACHE_SEAM_POSES } from './fieldCacheSeamPoses';
import { GPU_COUNT_INIT_SCRIPT } from './gpuCountInitScript';
import { FIELD_PERF_POSES } from './fieldPerfPoses';
import { measureFieldCache } from './measureFieldCache';

const BASE = {
  fieldDivisor: 6,
  dustDivisor: 5,
  youngDivisor: 2,
  shellsDivisor: 1,
  digDivisor: 4,
  analyticField: true,
  // Pinned off: at a still pose a served cache would be reported as the tiers' cost.
  fieldCache: false,
};
const KNOCKOUTS = {
  field: { fieldDivisor: 64 },
  young: { youngDivisor: 64 },
  dustMap: { dustDivisor: 64 },
  dig: { digDivisor: 64 },
  shells: { shellsDivisor: 64 },
} as const;
const FIELD_OFF = { analyticField: false };
const WARN_DRIFT_MS = 0.3;

/** Page code as a string: tsx injects `__name` into serialised functions, which the page lacks. */
const MEASURE_BODY = `async ({ pose, patch, base }) => {
  const e = window.__probeEngine;
  e.setAutoRotate(false);
  e.setRender({ ...base, ...patch });
  e.setView(pose, true);
  for (let i = 0; i < 200; i++) e.step(performance.now() + i * 16);
  await e.sample();
  const reps = [];
  for (let r = 0; r < 5; r++) {
    let t0 = performance.now();
    e.step(); await e.sample();
    const t1 = performance.now() - t0;
    t0 = performance.now();
    for (let i = 0; i < 41; i++) e.step();
    await e.sample();
    reps.push((performance.now() - t0 - t1) / 40);
  }
  reps.sort((a, b) => a - b);
  return reps[2];
}`;

/** GPU calls per frame by label, camera still then camera moving (see gpuCountInitScript). */
const COUNT_BODY = `async ({ pose, base }) => {
  const e = window.__probeEngine;
  const FRAMES = 40;
  e.setAutoRotate(false);
  e.setRender({ ...base });
  e.setView(pose, true);
  for (let i = 0; i < 200; i++) e.step(performance.now() + i * 16);
  await e.sample();
  const run = async (move) => {
    for (const k of Object.keys(window.__gpuCounts)) delete window.__gpuCounts[k];
    for (let i = 0; i < FRAMES; i++) {
      if (move) e.setView({ az: pose.az + (i + 1) * 0.01 });
      e.step();
    }
    const out = {};
    for (const [k, v] of Object.entries(window.__gpuCounts)) out[k] = v / FRAMES;
    await e.sample(); // after the read: the readback's own submits are not frames
    return out;
  };
  return { rest: await run(false), moving: await run(true) };
}`;

const url = argValue(process.argv, '--url') ?? 'http://localhost:5173';
const only = argValue(process.argv, '--pose')?.split(',');
const asJson = process.argv.includes('--json');
const mode = argValue(process.argv, '--mode') ?? 'tiers';
if (mode !== 'tiers' && mode !== 'cache') throw new Error(`unknown --mode ${mode}; known: cache`);
const diff = process.argv.includes('--diff');
const outDir = argValue(process.argv, '--out');
if (diff && outDir === undefined) throw new Error('--diff needs --out <dir> for its images');
const known = diff ? [...FIELD_PERF_POSES, ...FIELD_CACHE_SEAM_POSES] : FIELD_PERF_POSES;
const poses = known.filter((p) => only === undefined || only.includes(p.name));
if (poses.length === 0) {
  throw new Error(`unknown --pose ${only}; known: ${known.map((p) => p.name).join(', ')}`);
}
const tolerance = argValue(process.argv, '--tolerance');
const cacheBase =
  tolerance === undefined ? BASE : { ...BASE, fieldCacheEyeTolerance: Number(tolerance) };
const VIEWPORT = { width: 1400, height: 900 };
const DEVICE_SCALE = 2;
const f = (x: number): string => x.toFixed(2);

const browser = await launchChromium();
try {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DEVICE_SCALE });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(GPU_COUNT_INIT_SCRIPT);
  await page.goto(`${url}/?probeReadback`);
  await page.waitForFunction('window.__probeEngine != null', null, { timeout: 60_000 });
  await page.waitForTimeout(4000);

  const measure = (pose: object, patch: object): Promise<number> =>
    page.evaluate(`(${MEASURE_BODY})(${JSON.stringify({ pose, patch, base: BASE })})`);

  if (diff && outDir !== undefined) {
    mkdirSync(outDir, { recursive: true });
    // `grab` point-samples the scene into a square: at the canvas height every row is a real one.
    const size = VIEWPORT.height * DEVICE_SCALE;
    const rows: FieldCacheDiffRow[] = [];
    for (const pose of poses)
      rows.push(await diffFieldCache(page, pose, { base: cacheBase, size, outDir }));
    if (asJson) console.log(JSON.stringify(rows, null, 2));
    else {
      console.table(
        rows.map((r) => ({
          pose: r.pose,
          'mean /255': r.mean.toFixed(3),
          'p99.9 /255': r.p999,
          'max /255': r.max,
          pass: r.pass,
        })),
      );
      console.log(`off, on and x16 difference images: ${outDir}`);
    }
  } else if (mode === 'cache') {
    const rows: FieldCachePerfRow[] = [];
    for (const pose of poses) rows.push(await measureFieldCache(page, pose, cacheBase));
    if (asJson) console.log(JSON.stringify(rows, null, 2));
    else {
      console.table(
        rows.map((r) => ({
          pose: r.pose,
          direct: f(r.direct),
          'direct (last)': f(r.directLast),
          hit: f(r.hit),
          look: f(r.look),
          'build mean': f(r.buildMean),
          'build worst': f(r.buildWorst),
          'worst raw, build / direct': `${f(r.buildWorstRaw)} / ${f(r.directWorstRaw)}`,
          'build steps': r.buildSteps,
          'frames to ready': r.buildReadyFrames,
          'submits hit/build': `${r.submitsHit} / ${r.submitsBuild}`,
          'cache MB': (r.cacheBytes / 1e6).toFixed(0),
        })),
      );
      // Expected: on equals off within 0.1 ms, and no step built while the eye moves.
      console.table(
        rows.map((r) => ({
          pose: r.pose,
          'moving, cache off': f(r.movingOff),
          'moving, cache on': f(r.movingOn),
          'steps built moving': r.movingBuilt,
          'look stayed ready': r.lookStayedReady,
        })),
      );
    }
  } else {
    const rows: FieldPerfRow[] = [];
    for (const { name, pose } of poses) {
      const total = await measure(pose, {});
      const drops = {} as Record<keyof typeof KNOCKOUTS, number>;
      for (const [tier, patch] of Object.entries(KNOCKOUTS)) {
        drops[tier as keyof typeof KNOCKOUTS] = total - (await measure(pose, patch));
      }
      const fieldOff = await measure(pose, FIELD_OFF);
      const totalLast = await measure(pose, {});
      if (Math.abs(total - totalLast) > WARN_DRIFT_MS) {
        console.error(
          `warning: ${name} drifted ${total.toFixed(2)} -> ${totalLast.toFixed(2)} ms between first and last 'all'`,
        );
      }
      const counts: FieldPerfRow['counts'] = await page.evaluate(
        `(${COUNT_BODY})(${JSON.stringify({ pose, base: BASE })})`,
      );
      rows.push({ pose: name, total, drops, fieldOff, totalLast, counts });
    }

    if (asJson) console.log(JSON.stringify(rows, null, 2));
    else {
      console.table(
        rows.map((r) => ({
          pose: r.pose,
          total: f(r.total),
          'total (last)': f(r.totalLast),
          ...Object.fromEntries(Object.entries(r.drops).map(([k, v]) => [k, f(v)])),
          'field off': f(r.fieldOff),
        })),
      );
      // Expected: 0 compute passes (no keyed stage re-ran) and 1 submit per frame.
      const sum = (c: Record<string, number>, prefix: string): number =>
        Object.entries(c).reduce((n, [k, v]) => n + (k.startsWith(prefix) ? v : 0), 0);
      console.table(
        rows.map((r) => ({
          pose: r.pose,
          'compute/frame rest': sum(r.counts.rest, 'compute:'),
          'compute/frame moving': sum(r.counts.moving, 'compute:'),
          'submit/frame rest': r.counts.rest.submit ?? 0,
          'submit/frame moving': r.counts.moving.submit ?? 0,
          'compute labels': Object.keys({ ...r.counts.rest, ...r.counts.moving })
            .filter((k) => k.startsWith('compute:'))
            .join(' '),
        })),
      );
    }
  }
} finally {
  await browser.close();
}
