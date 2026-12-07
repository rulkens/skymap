/**
 * diffFieldCache — the direction cache's acceptance test at one pose: the
 * frame with the cache off, then on once every face is built, both grabbed in
 * ONE page session (two page loads place dust slightly differently), 8-bit
 * after tone map. Writes both and their ×16 difference as PNGs.
 */
import type { Page } from '@playwright/test';
import sharp from 'sharp';

import type { FieldCacheDiffRow } from '../@types/perf/FieldCacheDiffRow';
import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';

/** Pass bounds, in 1/255 steps: the mean, and the 99.9th percentile. */
const MAX_MEAN = 0.5;
const MAX_P999 = 3;
const DIFF_GAIN = 16;

/** Page code as a string: tsx injects `__name` into serialised functions, which the page lacks. */
const DIFF_BODY = `async ({ pose, base, size }) => {
  const e = window.__probeEngine;
  const base64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  };
  e.setAutoRotate(false);
  e.setRender({ ...base, fieldCache: false });
  e.setView(pose, true);
  for (let i = 0; i < 60; i++) e.step(performance.now() + i * 16);
  const off = await e.grab(size);
  e.setRender({ fieldCache: true });
  for (let i = 0; i < 600 && e.fieldCacheStatus().phase !== 'ready'; i++) e.step();
  const status = e.fieldCacheStatus();
  if (status.phase !== 'ready') throw new Error('cache never ready: ' + JSON.stringify(status));
  const on = await e.grab(size);
  if (e.fieldCacheStatus().phase !== 'ready') throw new Error('the grab was not served');
  return { off: base64(off.data), on: base64(on.data) };
}`;

export async function diffFieldCache(
  page: Page,
  { name, pose: named }: FieldPerfPose,
  options: { readonly base: object; readonly size: number; readonly outDir: string },
): Promise<FieldCacheDiffRow> {
  const { base, size, outDir } = options;
  // The target spelled out: `setView` keeps the last one when a pose has none.
  const pose = { ...named, target: named.target ?? [0, 0, 0] };
  const grabs: { off: string; on: string } = await page.evaluate(
    `(${DIFF_BODY})(${JSON.stringify({ pose, base, size })})`,
  );
  const off = Buffer.from(grabs.off, 'base64');
  const on = Buffer.from(grabs.on, 'base64');

  const pixels = size * size;
  const diff = Buffer.alloc(pixels * 3);
  const histogram = new Uint32Array(256);
  let sum = 0;
  let max = 0;
  for (let p = 0; p < pixels; p++) {
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(off[p * 4 + c]! - on[p * 4 + c]!);
      sum += d;
      max = Math.max(max, d);
      histogram[d]!++;
      diff[p * 3 + c] = Math.min(255, d * DIFF_GAIN);
    }
  }
  let seen = 0;
  const p999 = histogram.findIndex((count) => (seen += count) >= pixels * 3 * 0.999);
  const mean = sum / (pixels * 3);

  const file = (kind: string): string => `${outDir}/${name}-${kind}.png`;
  const rgba = { raw: { width: size, height: size, channels: 4 as const } };
  await sharp(off, rgba).png().toFile(file('off'));
  await sharp(on, rgba).png().toFile(file('on'));
  await sharp(diff, { raw: { width: size, height: size, channels: 3 } })
    .png()
    .toFile(file('diff16'));
  return {
    pose: name,
    mean,
    p999,
    max,
    pass: mean <= MAX_MEAN && p999 <= MAX_P999,
    off: file('off'),
    on: file('on'),
    diff16: file('diff16'),
  };
}
