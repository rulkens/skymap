/**
 * measureFieldPerf — wall-clock ms per frame of the galaxy workbench's Milky Way
 * field at fixed poses, and what each tier costs (the drop when its target goes
 * to divisor 64).
 *
 *   npm run galaxy-renderer:perf -- --url http://localhost:5400 [--pose in-disc] [--json]
 *
 * Wall clock, not GPU timestamps: those are ordinal on a tiled GPU (see the
 * README). A frame is (41 steps + one readback) minus (1 step + readback), over
 * 40, so the readback that forces the GPU to finish is not counted. 'all' runs
 * first and last per pose; a gap over WARN_DRIFT_MS means the machine moved
 * under the measurement (thermals, another GPU client).
 */
import { launchChromium } from '../../utils/browser/launchChromium';
import { argValue } from '../../utils/cli/argValue';
import type { FieldPerfRow } from '../@types/perf/FieldPerfRow';
import { FIELD_PERF_POSES } from './fieldPerfPoses';

const BASE = {
  fieldDivisor: 6,
  dustDivisor: 5,
  youngDivisor: 2,
  shellsDivisor: 1,
  digDivisor: 4,
  analyticField: true,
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

const url = argValue(process.argv, '--url') ?? 'http://localhost:5173';
const only = argValue(process.argv, '--pose');
const asJson = process.argv.includes('--json');
const poses = FIELD_PERF_POSES.filter((p) => only === undefined || p.name === only);
if (poses.length === 0) {
  throw new Error(
    `unknown --pose ${only}; known: ${FIELD_PERF_POSES.map((p) => p.name).join(', ')}`,
  );
}

const browser = await launchChromium();
try {
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.goto(`${url}/?probeReadback`);
  await page.waitForFunction('window.__probeEngine != null', null, { timeout: 60_000 });
  await page.waitForTimeout(4000);

  const measure = (pose: object, patch: object): Promise<number> =>
    page.evaluate(`(${MEASURE_BODY})(${JSON.stringify({ pose, patch, base: BASE })})`);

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
    rows.push({ pose: name, total, drops, fieldOff, totalLast });
  }

  if (asJson) console.log(JSON.stringify(rows, null, 2));
  else {
    const f = (x: number): string => x.toFixed(2);
    console.table(
      rows.map((r) => ({
        pose: r.pose,
        total: f(r.total),
        'total (last)': f(r.totalLast),
        ...Object.fromEntries(Object.entries(r.drops).map(([k, v]) => [k, f(v)])),
        'field off': f(r.fieldOff),
      })),
    );
  }
} finally {
  await browser.close();
}
