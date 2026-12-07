/**
 * measureFieldAblation — what a draw, a composite or a coarser target costs, as the
 * reference frame minus the frame without it. A splat pass is priced by dropping its
 * draw call (the target is still cleared and composited, so composites cancel). Run it
 * against a temporary shader edit (quads collapsed, fragment returning early) to split a
 * pass into vertex, raster and shading cost. Usage: tools/galaxy-renderer/README.md.
 *
 * Wall clock, same frame arithmetic as measureFieldPerf. Every config is measured beside
 * its own reference, in alternating order, because a single reference per round drifted
 * by 0.3-0.5 ms against configs measured a minute later.
 */
import { launchChromium } from '../../utils/browser/launchChromium';
import { argValue } from '../../utils/cli/argValue';
import { FIELD_PERF_POSES } from './fieldPerfPoses';

const BASE = {
  fieldDivisor: 6,
  dustDivisor: 5,
  youngDivisor: 2,
  shellsDivisor: 1,
  digDivisor: 4,
  analyticField: true,
};
const PASS_LABELS = {
  field: 'galaxy:fieldPass',
  dustMap: 'galaxy:dustMapPass',
  young: 'galaxy:hiiPass:young',
  dig: 'galaxy:hiiPass:dig',
  shells: 'galaxy:hiiPass:shells',
} as const;
const SCENE_PASS = 'galaxy:scenePass';
/** `planFieldFrame`'s composite order: the encode order without the dust map. */
const COMPOSITE_ORDER = ['field', 'shells', 'young', 'dig'] as const;
const ALL_64 = {
  fieldDivisor: 64,
  dustDivisor: 64,
  youngDivisor: 64,
  shellsDivisor: 64,
  digDivisor: 64,
};

/**
 * Drops a draw call: `window.__skip['<pass label>']` drops every draw of that render
 * pass, `'<pass label>#<n>'` only its n-th.
 */
const SKIP_INIT_SCRIPT = `(() => {
  window.__skip = {};
  const brp = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (d) {
    const p = brp.call(this, d);
    p.__label = (d && d.label) || '';
    p.__draws = 0;
    return p;
  };
  const draw = GPURenderPassEncoder.prototype.draw;
  GPURenderPassEncoder.prototype.draw = function (v, i, fv, fi) {
    const nth = this.__label + '#' + this.__draws++;
    if (window.__skip[this.__label] || window.__skip[nth]) return undefined;
    return draw.call(this, v, i, fv, fi);
  };
})()`;

/** Page code as a string: tsx injects `__name` into serialised functions, which the page lacks. */
const MEASURE_BODY = `async ({ pose, base, configs, rounds }) => {
  const e = window.__probeEngine;
  const median = (xs) => {
    const s = xs.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const measure = async (c) => {
    window.__skip = Object.fromEntries(c.skip.map((l) => [l, true]));
    e.setRender({ ...base, ...c.patch });
    // Long enough for the GPU's own state to follow the new load before timing it.
    for (let i = 0; i < 30; i++) e.step();
    await e.sample();
    const reps = [];
    for (let k = 0; k < 2; k++) {
      let t0 = performance.now();
      e.step(); await e.sample();
      const t1 = performance.now() - t0;
      t0 = performance.now();
      for (let i = 0; i < 41; i++) e.step();
      await e.sample();
      reps.push((performance.now() - t0 - t1) / 40);
    }
    return Math.min(...reps);
  };
  e.setAutoRotate(false);
  e.setRender({ ...base });
  e.setView(pose, true);
  for (let i = 0; i < 200; i++) e.step(performance.now() + i * 16);
  await e.sample();
  const refs = [];
  const saved = configs.map(() => []);
  for (let r = 0; r < rounds; r++) {
    for (let c = 1; c < configs.length; c++) {
      let ref, got;
      if ((r + c) % 2 === 0) { ref = await measure(configs[0]); got = await measure(configs[c]); }
      else { got = await measure(configs[c]); ref = await measure(configs[0]); }
      refs.push(ref);
      saved[c].push(ref - got);
    }
  }
  window.__skip = {};
  refs.sort((a, b) => a - b);
  return {
    total: median(refs),
    totalMin: refs[0],
    totalMax: refs[refs.length - 1],
    saved: saved.map((s) => (s.length ? median(s) : 0)),
  };
}`;

const url = argValue(process.argv, '--url') ?? 'http://localhost:5173';
const only = argValue(process.argv, '--pose');
const tag = argValue(process.argv, '--tag') ?? 'full';
const asJson = process.argv.includes('--json');
const poses = FIELD_PERF_POSES.filter(
  (p) => only === undefined || only.split(',').includes(p.name),
);

// --minimal: only the per-pass costs, more rounds, for ablation builds where the controls
// add nothing. Rounds are even so both measuring orders weigh the same.
const minimal = process.argv.includes('--minimal');
const rounds = minimal ? 4 : 2;
const configs = [
  { name: 'all', skip: [] as string[], patch: {} },
  ...Object.entries(PASS_LABELS)
    .filter(([tier]) => !minimal || tier !== 'shells')
    .map(([tier, label]) => ({ name: tier, skip: [label], patch: {} })),
  ...(minimal
    ? []
    : [
        { name: 'every', skip: Object.values(PASS_LABELS) as string[], patch: {} },
        // The scene pass draws the sprite aggregate first, then one upsample per composite.
        ...(['field', 'young'] as const).map((tier) => ({
          name: `composite:${tier}`,
          skip: [`${SCENE_PASS}#${COMPOSITE_ORDER.indexOf(tier) + 1}`],
          patch: {},
        })),
        {
          name: 'composites',
          skip: COMPOSITE_ORDER.map((_, i) => `${SCENE_PASS}#${i + 1}`),
          patch: {},
        },
        { name: 'all@64', skip: [], patch: ALL_64 },
        // Coarser targets, to check that a pass's fragment cost scales with its texel count.
        { name: 'young@3', skip: [], patch: { youngDivisor: 3 } },
        { name: 'young@4', skip: [], patch: { youngDivisor: 4 } },
        { name: 'field@12', skip: [], patch: { fieldDivisor: 12 } },
        { name: 'fieldOff', skip: [], patch: { analyticField: false } },
      ]),
];

const browser = await launchChromium();
try {
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(SKIP_INIT_SCRIPT);
  await page.goto(`${url}/?probeReadback`);
  await page.waitForFunction('window.__probeEngine != null', null, { timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const { name, pose } of poses) {
    const res: { total: number; totalMin: number; totalMax: number; saved: number[] } =
      await page.evaluate(
        `(${MEASURE_BODY})(${JSON.stringify({ pose, base: BASE, configs, rounds })})`,
      );
    // Every column after the totals is "ms saved by this config" (reference minus config).
    const row: Record<string, number> = {
      total: res.total,
      totalMin: res.totalMin,
      totalMax: res.totalMax,
    };
    configs.forEach((c, i) => {
      if (i > 0) row[c.name] = res.saved[i]!;
    });
    if (asJson) console.log(JSON.stringify({ tag, pose: name, ...row }));
    else
      console.log(
        tag,
        name,
        Object.entries(row)
          .map(([k, v]) => `${k} ${v.toFixed(2)}`)
          .join('  '),
      );
  }
} finally {
  await browser.close();
}
