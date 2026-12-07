/**
 * fieldCensus — a CPU mirror of the Milky Way field's quad maths: per pose and tier, which
 * `splatNdc` branch each instance takes, the target texels today's quads rasterise, how many
 * pass the cut, and what tighter bounds would rasterise. No timing; it reads the live records
 * and the headers the renderer wrote. Usage: tools/galaxy-renderer/README.md, "Field census".
 *
 * `--raw <file>` splits the run: the browser phase writes the file when missing, later runs
 * analyse it with no browser. `--gpu-count` reads the arm/spur-cloud rendered sums, which
 * count fragments only while fieldSplat's fragment is patched to return vec4(1,0,0,0) after
 * the cut test. `--floors` / `--dust-floors` set the candidate floors; `--dust-floor-error`
 * prices the dust floors as a change of transmittance.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { launchChromium } from '../../utils/browser/launchChromium';
import { argValue } from '../../utils/cli/argValue';
import { FIELD_PERF_POSES } from './fieldPerfPoses';
import type { FieldCensusBound } from '../@types/perf/FieldCensusBound';
import type { FieldCensusHeader } from '../@types/perf/FieldCensusHeader';
import type { FieldCensusInstance } from '../@types/perf/FieldCensusInstance';
import type { FieldCensusPoseCapture } from '../@types/perf/FieldCensusPoseCapture';
import type { FieldCensusRaw } from '../@types/perf/FieldCensusRaw';
import type { FieldCensusRecords } from '../@types/perf/FieldCensusRecords';
import type { FieldCensusRect } from '../@types/perf/FieldCensusRect';
import type { FieldCensusTierTotals } from '../@types/perf/FieldCensusTierTotals';
import type { FieldCensusView } from '../@types/perf/FieldCensusView';

const BASE = {
  fieldDivisor: 6,
  dustDivisor: 5,
  youngDivisor: 2,
  shellsDivisor: 1,
  digDivisor: 4,
  analyticField: true,
  // Pinned off: a served cache draws none of the passes this counts.
  fieldCache: false,
};
const CUT = 4.5;
const CUT2 = CUT * CUT;
const REC = 16;
const SQRT_2PI = Math.sqrt(2 * Math.PI);

/** erfc to about 1.5e-7 (Abramowitz and Stegun 7.1.26): enough for a fraction of a column. */
function erfc(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly =
    t *
    (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const y = poly * Math.exp(-x * x);
  return x >= 0 ? y : 2 - y;
}

/** Captures every header write and draw call, so the census uses the renderer's own bytes. */
const INIT_SCRIPT = `(() => {
  const c = (window.__census = { headers: {}, draws: {} });
  const wb = GPUQueue.prototype.writeBuffer;
  GPUQueue.prototype.writeBuffer = function (buf, off, data, ...rest) {
    if (data instanceof Float32Array && data.length === 68 && buf.label) c.headers[buf.label] = Array.from(data);
    return wb.call(this, buf, off, data, ...rest);
  };
  const brp = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (d) {
    const p = brp.call(this, d);
    p.__label = (d && d.label) || '(unlabelled)';
    return p;
  };
  const draw = GPURenderPassEncoder.prototype.draw;
  GPURenderPassEncoder.prototype.draw = function (v, i, fv, fi) {
    (c.draws[this.__label] ??= []).push([v, i ?? 1, fi ?? 0]);
    return draw.call(this, v, i, fv, fi);
  };
})()`;

const RECORDS_BODY = `async () => {
  const p = window.__probeEngine.probe;
  const b64 = (f32) => {
    const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fc = p.fieldCounts;
  const segs = p.hiiSegments.map((s) => ({ label: s.label, first: s.first, count: s.count }));
  const hiiCount = segs.reduce((n, s) => Math.max(n, s.first + s.count), 0);
  const emission = b64(await p.peekRecords('field', 0, fc.emission));
  const dust = b64(await p.peekRecords('field', fc.emission, fc.dust));
  const hii = b64(await p.peekRecords('hii', 0, hiiCount));
  const arm = p.armCloudReservation, spur = p.spurCloudReservation;
  const dustRb = await p.requestDustPlacementReadback();
  const armRb = await p.requestArmCloudPlacementReadback();
  const spurRb = await p.requestArmSpurCloudPlacementReadback();
  return {
    counts: { emission: fc.emission, primary: fc.primary, dust: fc.dust },
    segs, emission, dust, hii,
    arm: arm ? { offset: arm.offset, count: arm.count } : null,
    spur: spur ? { offset: spur.offset, count: spur.count } : null,
    renorm: { dust: dustRb ? dustRb.renormScale : 1, arm: armRb ? armRb.renormScale : 1, spur: spurRb ? spurRb.renormScale : 1 },
  };
}`;

const POSE_BODY = `async ({ pose, base, gpuCount }) => {
  const e = window.__probeEngine;
  e.setAutoRotate(false);
  e.setRender({ ...base });
  e.setView(pose, true);
  for (let i = 0; i < 200; i++) e.step(performance.now() + i * 16);
  await e.sample();
  window.__census.draws = {};
  e.step();
  const out = { headers: window.__census.headers, draws: window.__census.draws, gpu: null };
  if (gpuCount) {
    out.gpu = {
      arm: await e.probe.requestArmCloudRenderedFluxSum(),
      spur: await e.probe.requestArmSpurCloudRenderedFluxSum(),
    };
  }
  return out;
}`;

function hdrOf(raw: number[], size?: [number, number]): FieldCensusHeader {
  return {
    eye: raw.slice(0, 3),
    right: raw.slice(4, 7),
    up: raw.slice(8, 11),
    fwd: raw.slice(12, 15),
    tl: raw[16]!,
    tr: raw[17]!,
    td: raw[18]!,
    tu: raw[19]!,
    exposure: raw[3]! * raw[43]!,
    W: size ? size[0] : raw[26]!,
    H: size ? size[1] : raw[27]!,
    fadeStart: raw[62]!,
    fadeEnd: raw[63]!,
    cap: raw[64]!,
    cutFloor: raw[7]!,
  };
}

const rectArea = (r: FieldCensusRect): number =>
  Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
const rectClip = (a: FieldCensusRect, b: FieldCensusRect): FieldCensusRect => ({
  x0: Math.max(a.x0, b.x0),
  x1: Math.min(a.x1, b.x1),
  y0: Math.max(a.y0, b.y0),
  y1: Math.min(a.y1, b.y1),
});

/** Area of a convex polygon clipped to a rect (Sutherland–Hodgman + shoelace). */
function polyClipArea(poly: number[][], r: FieldCensusRect): number {
  let pts = poly;
  const edges: [number, number, number][] = [
    [1, 0, -r.x0],
    [-1, 0, r.x1],
    [0, 1, -r.y0],
    [0, -1, r.y1],
  ];
  for (const [a, b, c] of edges) {
    const out: number[][] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[(i + 1) % pts.length]!;
      const dp = a * p[0]! + b * p[1]! + c;
      const dq = a * q[0]! + b * q[1]! + c;
      if (dp >= 0) out.push(p);
      if (dp >= 0 !== dq >= 0) {
        const t = dp / (dp - dq);
        out.push([p[0]! + t * (q[0]! - p[0]!), p[1]! + t * (q[1]! - p[1]!)]);
      }
    }
    pts = out;
    if (pts.length < 3) return 0;
  }
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    s += p[0]! * q[1]! - q[0]! * p[1]!;
  }
  return Math.abs(s) / 2;
}

/** Eigenvalues of a symmetric 3x3, ascending (Smith's trigonometric form). */
function eig3(a: number, b: number, c: number, d: number, e: number, f: number): number[] {
  // [[a d e],[d b f],[e f c]]
  const p1 = d * d + e * e + f * f;
  const q = (a + b + c) / 3;
  if (p1 < 1e-30 * (q * q + 1e-300)) return [a, b, c].sort((x, y) => x - y);
  const p2 = (a - q) ** 2 + (b - q) ** 2 + (c - q) ** 2 + 2 * p1;
  const p = Math.sqrt(p2 / 6);
  const b00 = (a - q) / p;
  const b11 = (b - q) / p;
  const b22 = (c - q) / p;
  const b01 = d / p;
  const b02 = e / p;
  const b12 = f / p;
  const det =
    b00 * (b11 * b22 - b12 * b12) - b01 * (b01 * b22 - b12 * b02) + b02 * (b01 * b12 - b11 * b02);
  const phi = Math.acos(Math.max(-1, Math.min(1, det / 2))) / 3;
  const e1 = q + 2 * p * Math.cos(phi);
  const e3 = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  return [e3, 3 * q - e1 - e3, e1];
}

function viewOf(h: FieldCensusHeader): FieldCensusView {
  return {
    h,
    screen: { x0: h.tl, x1: h.tr, y0: h.td, y1: h.tu },
    sx: h.W / (h.tr - h.tl),
    sy: h.H / (h.tu - h.td),
  };
}

/**
 * One instance under one view. `k2s[0]` is the baseline cut²; the rest are the
 * adaptive cuts per floor. Everything is in tangent space (t = view xy / view z),
 * converted to texels by `sx`, `sy` at the end.
 */
function analyse(
  r: Float32Array,
  b: number,
  v: FieldCensusView,
  hii: boolean,
  ampScale: number,
  emission: boolean,
  floors: readonly number[],
  wantGeometry: boolean,
  adaptive: boolean,
): FieldCensusInstance & {
  q: (tx: number, ty: number) => { q: number; fwd: boolean; column: number };
  cMc: number;
  todayRect: FieldCensusRect | null;
  passRegion: FieldCensusRect | null;
  k2Today: number;
} {
  const h = v.h;
  const m00 = r[b]!;
  const m11 = r[b + 1]!;
  const m22 = r[b + 2]!;
  const amp = r[b + 3]! * ampScale;
  const m01 = r[b + 4]!;
  const m02 = r[b + 5]!;
  const m12 = r[b + 6]!;
  const R = r[b + 7]!;
  const colMax = Math.max(r[b + 8]!, r[b + 9]!, r[b + 10]!);
  const rel = [r[b + 12]! - h.eye[0]!, r[b + 13]! - h.eye[1]!, r[b + 14]! - h.eye[2]!];
  const B = [h.right, h.up, h.fwd];
  const dot = (p: number[], q: number[]): number => p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const c = [dot(rel, h.right), dot(rel, h.up), dot(rel, h.fwd)];
  const vx = c[0]!;
  const vy = c[1]!;
  const vz = c[2]!;
  const Mw = (p: number[]): number[] => [
    m00 * p[0]! + m01 * p[1]! + m02 * p[2]!,
    m01 * p[0]! + m11 * p[1]! + m12 * p[2]!,
    m02 * p[0]! + m12 * p[1]! + m22 * p[2]!,
  ];
  const MB = B.map(Mw);
  const M: number[][] = [0, 1, 2].map((i) => [0, 1, 2].map((j) => dot(B[i]!, MB[j]!)));
  const Mc = [0, 1, 2].map((i) => M[i]![0]! * vx + M[i]![1]! * vy + M[i]![2]! * vz);
  const cMc = Mc[0]! * vx + Mc[1]! * vy + Mc[2]! * vz;
  const detM =
    M[0]![0]! * (M[1]![1]! * M[2]![2]! - M[1]![2]! ** 2) -
    M[0]![1]! * (M[0]![1]! * M[2]![2]! - M[1]![2]! * M[0]![2]!) +
    M[0]![2]! * (M[0]![1]! * M[1]![2]! - M[1]![1]! * M[0]![2]!);
  const dead = !(amp > 0) || !(detM > 0) || !Number.isFinite(detM);

  // q on the LINE, as the shader evaluates it; fwd says the forward ray reaches it.
  // `column` is the forward ray's integral of amp * exp(-q/2): the dust tier's optical depth.
  const qAt = (tx: number, ty: number): { q: number; fwd: boolean; column: number } => {
    const dMd =
      M[0]![0]! * tx * tx +
      M[1]![1]! * ty * ty +
      M[2]![2]! +
      2 * (M[0]![1]! * tx * ty + M[0]![2]! * tx + M[1]![2]! * ty);
    const cMd = Mc[0]! * tx + Mc[1]! * ty + Mc[2]!;
    const q = Math.max(cMc - (cMd * cMd) / dMd, 0);
    const line = amp * Math.sqrt((2 * Math.PI * (tx * tx + ty * ty + 1)) / dMd) * Math.exp(-q / 2);
    return { q, fwd: cMd > 0, column: line * 0.5 * erfc(-cMd / Math.sqrt(2 * dMd)) };
  };

  // --- peak and luminosity ---
  const ev = dead ? [1, 1, 1] : eig3(m00, m11, m22, m01, m02, m12);
  const sigMax = 1 / Math.sqrt(ev[0]!);
  const sigMin = 1 / Math.sqrt(ev[2]!);
  const gain = amp * (emission ? colMax * h.exposure : 1) * SQRT_2PI;
  const peak = dead ? 0 : gain * sigMax;
  const lum = dead ? 0 : (amp * (emission ? colMax : 1) * SQRT_2PI ** 3) / Math.sqrt(detM);
  // splatCutSq: the largest variance bounded by tr(Sigma^4)^(1/4), so the cut is view-independent.
  const varBound = Math.sqrt(Math.sqrt(ev.reduce((sum, e) => sum + e ** -4, 0)));
  let k2Today = CUT2;
  if (adaptive && h.cutFloor > 0)
    k2Today = dead
      ? 0
      : Math.min(CUT2, Math.max(0, 2 * Math.log((gain * Math.sqrt(varBound)) / h.cutFloor)));

  let S: number[] | null = null;
  if (!dead) {
    const i00 = (M[1]![1]! * M[2]![2]! - M[1]![2]! ** 2) / detM;
    const i01 = (M[0]![2]! * M[1]![2]! - M[0]![1]! * M[2]![2]!) / detM;
    const i02 = (M[0]![1]! * M[1]![2]! - M[0]![2]! * M[1]![1]!) / detM;
    const i11 = (M[0]![0]! * M[2]![2]! - M[0]![2]! ** 2) / detM;
    const i12 = (M[0]![1]! * M[0]![2]! - M[0]![0]! * M[1]![2]!) / detM;
    const i22 = (M[0]![0]! * M[1]![1]! - M[0]![1]! ** 2) / detM;
    S = [i00, i01, i02, i11, i12, i22];
  }
  const INF = 1e30;
  // The interval of screen tangents on one axis whose plane through the eye cuts the ellipsoid's
  // forward part: n = (1, 0, -tau), n^T A n = a0 - 2 tau a1 + tau^2 a2 <= 0.
  const axis = (
    a0: number,
    a1: number,
    a2: number,
    side: number,
    front: boolean,
  ): [number, number] => {
    const disc = a1 * a1 - a0 * a2;
    if (front) {
      const s = Math.sqrt(Math.max(disc, 0));
      return [(a1 - s) / a2, (a1 + s) / a2];
    }
    if (disc < 0 || a2 === 0) return [-INF, INF];
    const s = Math.sqrt(disc);
    const r1 = (a1 - s) / a2;
    const r2 = (a1 + s) / a2;
    return side > 0 ? [Math.max(r1, r2), INF] : [-INF, Math.min(r1, r2)];
  };
  // The axis-aligned tangent box of a cut ellipsoid (covariance `cov`, eye at squared
  // Mahalanobis distance `eyeQ`): splatSilhouette's tangentInterval on both axes.
  const tangentBox = (k2: number, cov: number[], eyeQ: number): FieldCensusRect | null => {
    if (eyeQ <= k2) return { x0: -INF, x1: INF, y0: -INF, y1: INF };
    const a22 = vz * vz - k2 * cov[5]!;
    const front = a22 > 1e-9 * (vz * vz + k2 * cov[5]!);
    if (front && vz < 0) return null;
    const ix = axis(
      vx * vx - k2 * cov[0]!,
      vx * vz - k2 * cov[2]!,
      a22,
      vx * cov[5]! - vz * cov[2]!,
      front,
    );
    const iy = axis(
      vy * vy - k2 * cov[3]!,
      vy * vz - k2 * cov[4]!,
      a22,
      vy * cov[5]! - vz * cov[4]!,
      front,
    );
    return { x0: ix[0], x1: ix[1], y0: iy[0], y1: iy[1] };
  };

  // --- today's splatNdc, branch for branch (the quad cap is not mirrored: it ships at 0) ---
  const bound = CUT * R;
  const dist2 = vx * vx + vy * vy + vz * vz;
  let cls: FieldCensusInstance['cls'] = 'quad';
  let todayRect: FieldCensusRect | null = null;
  const fadeActive = hii && h.fadeStart > h.fadeEnd && h.fadeStart > 0;
  if (fadeActive && Math.sqrt(dist2) <= h.fadeEnd * R) cls = 'nearfade';
  else if (!(R > 0) || !(k2Today > 0)) cls = 'floor';
  else if (vz < -bound) cls = 'behind';
  else {
    let culled = false;
    if (dist2 > bound * bound) {
      const distEye = Math.sqrt(dist2);
      const sinC = bound / distEye;
      const cosC = Math.sqrt(Math.max(0, 1 - sinC * sinC));
      const cosA = vz / distEye;
      const thx = Math.max(Math.abs(h.tl), Math.abs(h.tr));
      const thy = Math.max(Math.abs(h.td), Math.abs(h.tu));
      const tanDiag = Math.hypot(thx, thy);
      const cosDiag = 1 / Math.sqrt(1 + tanDiag * tanDiag);
      const sinDiag = tanDiag * cosDiag;
      culled = cosA < cosDiag * cosC - sinDiag * sinC;
    }
    const sphere = tangentBox(CUT2, [R * R, 0, 0, R * R, 0, R * R], dist2 / (R * R));
    // An M that is not positive definite draws the truncation sphere alone.
    const ellipsoid = S ? tangentBox(k2Today, S, cMc) : sphere;
    if (culled) cls = 'angular';
    else if (!sphere || !ellipsoid) cls = 'empty';
    else {
      // Only the ellipsoid's box is padded: one texel plus 1e-3 of its own extent.
      const padX = 1 / v.sx + 1e-3 * Math.min(ellipsoid.x1 - ellipsoid.x0, 2 * (h.tr - h.tl));
      const padY = 1 / v.sy + 1e-3 * Math.min(ellipsoid.y1 - ellipsoid.y0, 2 * (h.tu - h.td));
      const padded = {
        x0: ellipsoid.x0 - padX,
        x1: ellipsoid.x1 + padX,
        y0: ellipsoid.y0 - padY,
        y1: ellipsoid.y1 + padY,
      };
      const rect = rectClip(rectClip(padded, sphere), v.screen);
      if (rectArea(rect) <= 0) cls = 'empty';
      else {
        todayRect = rect;
        if (rectArea(rect) >= 0.999 * rectArea(v.screen)) cls = 'fullscreen';
      }
    }
  }
  const pxArea = v.sx * v.sy;
  const now = todayRect ? rectArea(todayRect) * pxArea : 0;

  // k2s[0] is today's cut; the rest are candidate floors, never looser than today's.
  const k2s = [
    k2Today,
    ...floors.map((f) => (peak > 0 ? Math.min(k2Today, Math.max(0, 2 * Math.log(peak / f))) : 0)),
  ];

  // --- candidate bounds ---
  const clipTo = todayRect ?? { x0: 0, x1: 0, y0: 0, y1: 0 };
  const boundAt = (k2: number): FieldCensusBound => {
    const none = {
      t1: 0,
      t2: 0,
      culled: true,
      full: false,
      front: false,
      rMin: 0,
      t1Rect: null,
      obb: null,
    };
    if (!S || !(k2 > 0) || !todayRect) return none;
    if (cMc <= k2) {
      const a = rectArea(clipTo) * pxArea;
      return {
        t1: a,
        t2: a,
        culled: false,
        full: true,
        front: false,
        rMin: INF,
        t1Rect: clipTo,
        obb: null,
      };
    }
    const a22 = vz * vz - k2 * S[5]!;
    const front = a22 > 1e-9 * (vz * vz + k2 * S[5]!);
    if (front && vz < 0) return none;
    const ix = axis(
      vx * vx - k2 * S[0]!,
      vx * vz - k2 * S[2]!,
      a22,
      vx * S[5]! - vz * S[2]!,
      front,
    );
    const iy = axis(
      vy * vy - k2 * S[3]!,
      vy * vz - k2 * S[4]!,
      a22,
      vy * S[5]! - vz * S[4]!,
      front,
    );
    const t1Rect = rectClip({ x0: ix[0], x1: ix[1], y0: iy[0], y1: iy[1] }, clipTo);
    const t1 = rectArea(t1Rect) * pxArea;
    let t2 = t1;
    let rMin = 0;
    let obb: number[][] | null = null;
    if (front) {
      // Conic d^T C d >= 0 on z = 1, C = (Mc)(Mc)^T - (cMc - k2) M; N = -C2 is positive definite.
      const w = cMc - k2;
      const n00 = w * M[0]![0]! - Mc[0]! * Mc[0]!;
      const n01 = w * M[0]![1]! - Mc[0]! * Mc[1]!;
      const n11 = w * M[1]![1]! - Mc[1]! * Mc[1]!;
      const g0 = Mc[0]! * Mc[2]! - w * M[0]![2]!;
      const g1 = Mc[1]! * Mc[2]! - w * M[1]![2]!;
      const hh = Mc[2]! * Mc[2]! - w * M[2]![2]!;
      const det = n00 * n11 - n01 * n01;
      if (det > 0 && n00 > 0) {
        const t0x = (n11 * g0 - n01 * g1) / det;
        const t0y = (n00 * g1 - n01 * g0) / det;
        const val = hh + g0 * t0x + g1 * t0y;
        if (val > 0) {
          const tr = n00 + n11;
          const sq = Math.sqrt(Math.max((tr * tr) / 4 - det, 0));
          const l1 = tr / 2 + sq;
          const l2 = Math.max(tr / 2 - sq, 1e-300);
          let ex = n01;
          let ey = l1 - n00;
          if (Math.abs(ex) + Math.abs(ey) < 1e-300) {
            ex = n00 >= n11 ? 1 : 0;
            ey = n00 >= n11 ? 0 : 1;
          }
          const el = Math.hypot(ex, ey);
          ex /= el;
          ey /= el;
          const r1 = Math.sqrt(val / l1);
          const r2 = Math.sqrt(val / l2);
          rMin = r1;
          obb = [
            [t0x + r1 * ex - r2 * ey, t0y + r1 * ey + r2 * ex],
            [t0x - r1 * ex - r2 * ey, t0y - r1 * ey + r2 * ex],
            [t0x - r1 * ex + r2 * ey, t0y - r1 * ey - r2 * ex],
            [t0x + r1 * ex + r2 * ey, t0y + r1 * ey - r2 * ex],
          ];
          t2 = Math.min(t1, polyClipArea(obb, clipTo) * pxArea);
        }
      }
    }
    return { t1, t2, culled: t1 <= 0, full: false, front, rMin, t1Rect, obb };
  };
  const bounds = k2s.map(boundAt);

  // --- fragments that pass the cut, sampled inside today's rect ---
  let passLine = 0;
  let passRegion: FieldCensusRect | null = null;
  const passFwd = k2s.map(() => 0);
  if (wantGeometry && todayRect && now > 0 && !dead) {
    let region = todayRect;
    let nx = 48;
    let ny = 32;
    const a22 = vz * vz - k2Today * S![5]!;
    if (cMc > k2Today && a22 > 1e-9 * (vz * vz + k2Today * S![5]!)) {
      // The line conic is an ellipse (forward or mirror image): sample only its box.
      const ix = axis(vx * vx - k2Today * S![0]!, vx * vz - k2Today * S![2]!, a22, 0, true);
      const iy = axis(vy * vy - k2Today * S![3]!, vy * vz - k2Today * S![4]!, a22, 0, true);
      region = rectClip({ x0: ix[0], x1: ix[1], y0: iy[0], y1: iy[1] }, todayRect);
      nx = 16;
      ny = 16;
    }
    const area = rectArea(region) * pxArea;
    if (area > 0) {
      let nLine = 0;
      const nF = k2s.map(() => 0);
      for (let j = 0; j < ny; j++) {
        const ty = region.y0 + ((j + 0.5) / ny) * (region.y1 - region.y0);
        for (let i = 0; i < nx; i++) {
          const tx = region.x0 + ((i + 0.5) / nx) * (region.x1 - region.x0);
          const s = qAt(tx, ty);
          if (s.q <= k2Today) nLine++;
          for (let k = 0; k < k2s.length; k++) {
            const k2 = k2s[k]!;
            if (s.q <= k2 && (s.fwd || cMc <= k2)) nF[k]!++;
          }
        }
      }
      passLine = (nLine / (nx * ny)) * area;
      passRegion = region;
      for (let k = 0; k < k2s.length; k++) passFwd[k] = (nF[k]! / (nx * ny)) * area;
    }
  }

  // Smallest on-screen sigma in texels: from the conic where it is an ellipse in front.
  const b0 = bounds[0]!;
  let sigmaPx: number;
  if (dead) sigmaPx = 0;
  else if (cMc <= k2Today) sigmaPx = INF;
  else if (b0.front && b0.rMin > 0) sigmaPx = (b0.rMin / Math.sqrt(k2Today)) * v.sx;
  else sigmaPx = (sigMin / Math.hypot(vx, vy, vz)) * v.sx;

  return {
    cls,
    now,
    passLine,
    passFwd,
    bounds,
    sigmaPx,
    peak,
    lum,
    dead,
    q: qAt,
    cMc,
    todayRect,
    passRegion,
    k2Today,
  };
}

/** A tile-based GPU shades one tile at a time, so where the fragments pile up matters. */
const TILE = 32;

/** Spreads `amount` over the tiles a tangent-space rect overlaps, by overlap area. */
function addToTiles(
  grid: number[],
  nx: number,
  ny: number,
  r: FieldCensusRect,
  v: FieldCensusView,
  amount: number,
): void {
  const x0 = (r.x0 - v.screen.x0) * v.sx;
  const x1 = (r.x1 - v.screen.x0) * v.sx;
  const y0 = (r.y0 - v.screen.y0) * v.sy;
  const y1 = (r.y1 - v.screen.y0) * v.sy;
  const area = (x1 - x0) * (y1 - y0);
  if (!(area > 0) || !(amount > 0)) return;
  const density = amount / area;
  const i1 = Math.min(nx - 1, Math.floor(x1 / TILE));
  const j1 = Math.min(ny - 1, Math.floor(y1 / TILE));
  for (let j = Math.max(0, Math.floor(y0 / TILE)); j <= j1; j++) {
    const h = Math.min(y1, (j + 1) * TILE) - Math.max(y0, j * TILE);
    if (h <= 0) continue;
    for (let i = Math.max(0, Math.floor(x0 / TILE)); i <= i1; i++) {
      const w = Math.min(x1, (i + 1) * TILE) - Math.max(x0, i * TILE);
      if (w > 0) grid[j * nx + i]! += density * w * h;
    }
  }
}

function pct(sorted: number[], p: number): number {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]! : 0;
}

function census(
  recs: Float32Array,
  first: number,
  count: number,
  h: FieldCensusHeader,
  opts: {
    hii: boolean;
    emission: boolean;
    adaptive: boolean;
    floors: readonly number[];
    ampScale: (i: number) => number;
  },
): FieldCensusTierTotals {
  const v = viewOf(h);
  const a: FieldCensusTierTotals = {
    instances: count,
    dead: 0,
    cls: { behind: 0, angular: 0, nearfade: 0, floor: 0, empty: 0, fullscreen: 0, quad: 0 },
    quadOffscreen: 0,
    survivorsNow: 0,
    survivorsT2: 0,
    rasterFullscreen: 0,
    rasterQuad: 0,
    passFullscreen: 0,
    passLine: 0,
    passFwd: 0,
    t1: 0,
    t2: 0,
    t3: opts.floors.map((floor) => ({ floor, raster: 0, pass: 0, culled: 0, lightDropped: 0 })),
    smooth: { now4: 0, now8: 0, t24: 0, t28: 0, pass4: 0, pass8: 0, inst4: 0, inst8: 0 },
    peakPct: {},
    tiles: {
      size: TILE,
      nx: Math.ceil(h.W / TILE),
      ny: Math.ceil(h.H / TILE),
      raster: [],
      pass: [],
    },
  };
  const { nx: tnx, ny: tny } = a.tiles;
  a.tiles.raster = new Array<number>(tnx * tny).fill(0);
  a.tiles.pass = new Array<number>(tnx * tny).fill(0);
  const peaks: number[] = [];
  let lumAll = 0;
  const lumDropped = opts.floors.map(() => 0);
  for (let i = first; i < first + count; i++) {
    const r = analyse(
      recs,
      i * REC,
      v,
      opts.hii,
      opts.ampScale(i),
      opts.emission,
      opts.floors,
      true,
      opts.adaptive,
    );
    if (r.dead) a.dead++;
    a.cls[r.cls]++;
    if (r.cls === 'quad' && r.now <= 0) a.quadOffscreen++;
    if (r.now > 0) a.survivorsNow++;
    if (r.cls === 'fullscreen') {
      a.rasterFullscreen += r.now;
      a.passFullscreen += r.passLine;
    } else a.rasterQuad += r.now;
    a.passLine += r.passLine;
    a.passFwd += r.passFwd[0]!;
    if (r.todayRect) addToTiles(a.tiles.raster, tnx, tny, r.todayRect, v, r.now);
    if (r.passRegion) addToTiles(a.tiles.pass, tnx, tny, r.passRegion, v, r.passLine);
    const b0 = r.bounds[0]!;
    a.t1 += b0.t1;
    a.t2 += b0.t2;
    if (b0.t2 > 0) a.survivorsT2++;
    if (r.sigmaPx >= 4 && r.now > 0) {
      a.smooth.now4 += r.now;
      a.smooth.t24 += b0.t2;
      a.smooth.pass4 += r.passLine;
      a.smooth.inst4++;
    }
    if (r.sigmaPx >= 8 && r.now > 0) {
      a.smooth.now8 += r.now;
      a.smooth.t28 += b0.t2;
      a.smooth.pass8 += r.passLine;
      a.smooth.inst8++;
    }
    if (!r.dead) peaks.push(r.peak);
    lumAll += r.lum;
    for (let k = 0; k < opts.floors.length; k++) {
      const bk = r.bounds[k + 1]!;
      const t = a.t3[k]!;
      t.raster += bk.t2;
      t.pass += r.passFwd[k + 1]!;
      if (b0.t2 > 0 && bk.t2 <= 0) t.culled++;
      const k2 = r.peak > 0 ? Math.min(r.k2Today, 2 * Math.log(r.peak / opts.floors[k]!)) : 0;
      lumDropped[k]! += r.lum * Math.exp(-Math.max(k2, 0) / 2);
    }
  }
  peaks.sort((x, y) => x - y);
  for (const p of [0.01, 0.1, 0.5, 0.9, 0.99]) a.peakPct[`p${p * 100}`] = pct(peaks, p);
  a.peakPct.max = peaks[peaks.length - 1] ?? 0;
  for (let k = 0; k < opts.floors.length; k++)
    a.t3[k]!.lightDropped = lumAll > 0 ? lumDropped[k]! / lumAll : 0;
  return a;
}

/** Brute force: every forward-passing sample of a dense screen grid must lie inside T1 and T2. */
function verify(
  recs: Float32Array,
  first: number,
  count: number,
  h: FieldCensusHeader,
  hii: boolean,
): Record<string, number> {
  const v = viewOf(h);
  const NX = 240;
  const NY = 150;
  const cw = (v.screen.x1 - v.screen.x0) / NX;
  const ch = (v.screen.y1 - v.screen.y0) / NY;
  const out = {
    checked: 0,
    t1Violations: 0,
    t2Violations: 0,
    t1Loose: 0,
    tightChecked: 0,
    t1LooseOnScreen: 0,
    tightCheckedOnScreen: 0,
    bruteArea: 0,
    t1Area: 0,
    t2Area: 0,
  };
  const stride = Math.max(1, Math.floor(count / 400));
  for (let i = first; i < first + count; i += stride) {
    const r = analyse(recs, i * REC, v, hii, 1, true, [], false, false);
    if (r.dead || r.now <= 0) continue;
    const b0 = r.bounds[0]!;
    out.checked++;
    let bx0 = 1e30;
    let bx1 = -1e30;
    let by0 = 1e30;
    let by1 = -1e30;
    let n = 0;
    let bad1 = false;
    let bad2 = false;
    for (let j = 0; j < NY; j++) {
      const ty = v.screen.y0 + (j + 0.5) * ch;
      for (let k = 0; k < NX; k++) {
        const tx = v.screen.x0 + (k + 0.5) * cw;
        const s = r.q(tx, ty);
        if (!(s.q <= CUT2 && (s.fwd || r.cMc <= CUT2))) continue;
        n++;
        bx0 = Math.min(bx0, tx);
        bx1 = Math.max(bx1, tx);
        by0 = Math.min(by0, ty);
        by1 = Math.max(by1, ty);
        const t1r = b0.t1Rect;
        if (
          !t1r ||
          tx < t1r.x0 - 1e-9 ||
          tx > t1r.x1 + 1e-9 ||
          ty < t1r.y0 - 1e-9 ||
          ty > t1r.y1 + 1e-9
        )
          bad1 = true;
        if (b0.obb) {
          // inside a convex quad: same sign of the cross product on all four edges
          let pos = 0;
          let neg = 0;
          for (let e = 0; e < 4; e++) {
            const p = b0.obb[e]!;
            const q = b0.obb[(e + 1) % 4]!;
            const cr = (q[0]! - p[0]!) * (ty - p[1]!) - (q[1]! - p[1]!) * (tx - p[0]!);
            if (cr > 1e-12) pos++;
            else if (cr < -1e-12) neg++;
          }
          if (pos > 0 && neg > 0) bad2 = true;
        }
      }
    }
    if (bad1) out.t1Violations++;
    if (bad2) out.t2Violations++;
    out.bruteArea += n;
    const cell = cw * v.sx * ch * v.sy;
    out.t1Area += b0.t1 / cell;
    out.t2Area += b0.t2 / cell;
    if (n > 20 && b0.t1Rect && !b0.full) {
      out.tightChecked++;
      const t = b0.t1Rect;
      const slack = Math.max(
        (bx0 - t.x0) / cw,
        (t.x1 - bx1) / cw,
        (by0 - t.y0) / ch,
        (t.y1 - by1) / ch,
      );
      if (slack > 2.5) out.t1Loose++;
      // Only an ellipse wholly on screen can be held to "tight": a clipped one, or a
      // straddler's half-infinite bound, is exact for the whole conic, not its visible part.
      const s = v.screen;
      const inside =
        b0.front && t.x0 > s.x0 + cw && t.x1 < s.x1 - cw && t.y0 > s.y0 + ch && t.y1 < s.y1 - ch;
      if (inside) {
        out.tightCheckedOnScreen++;
        if (slack > 2.5) out.t1LooseOnScreen++;
      }
    }
  }
  return out;
}

/**
 * What a floor on a dust component's optical depth does to the transmittance map: per floor,
 * the change of exp(-tau) over a coarse grid of the map when every component stops at the
 * cut where its own column falls under the floor. Smooth columns only: no noise, no carve.
 */
function dustFloorError(
  recs: Float32Array,
  count: number,
  h: FieldCensusHeader,
  ampScale: number,
  floors: readonly number[],
): { floor: number; maxDelta: number; p99Delta: number; shareOver255: number; maxTau: number }[] {
  const v = viewOf(h);
  const NX = 280;
  const NY = 180;
  const cw = (v.screen.x1 - v.screen.x0) / NX;
  const ch = (v.screen.y1 - v.screen.y0) / NY;
  const tau = new Float64Array(NX * NY);
  const dropped = floors.map(() => new Float64Array(NX * NY));
  for (let n = 0; n < count; n++) {
    const r = analyse(recs, n * REC, v, false, ampScale, false, floors, false, false);
    const t = r.todayRect;
    if (r.dead || !t) continue;
    const k2s = floors.map((f) => Math.min(CUT2, Math.max(0, 2 * Math.log(r.peak / f))));
    const i1 = Math.min(NX - 1, Math.floor((t.x1 - v.screen.x0) / cw));
    const j1 = Math.min(NY - 1, Math.floor((t.y1 - v.screen.y0) / ch));
    for (let j = Math.max(0, Math.floor((t.y0 - v.screen.y0) / ch)); j <= j1; j++) {
      const ty = v.screen.y0 + (j + 0.5) * ch;
      for (let i = Math.max(0, Math.floor((t.x0 - v.screen.x0) / cw)); i <= i1; i++) {
        const sample = r.q(v.screen.x0 + (i + 0.5) * cw, ty);
        if (sample.q > CUT2) continue;
        tau[j * NX + i]! += sample.column;
        for (let k = 0; k < floors.length; k++)
          if (sample.q > k2s[k]!) dropped[k]![j * NX + i]! += sample.column;
      }
    }
  }
  return floors.map((floor, k) => {
    const deltas = Array.from(tau, (full, i) => Math.exp(dropped[k]![i]! - full) - Math.exp(-full));
    deltas.sort((x, y) => x - y);
    return {
      floor,
      maxDelta: deltas[deltas.length - 1]!,
      p99Delta: pct(deltas, 0.99),
      shareOver255: deltas.filter((d) => d > 1 / 255).length / deltas.length,
      maxTau: tau.reduce((m, x) => Math.max(m, x), 0),
    };
  });
}

const url = argValue(process.argv, '--url') ?? 'http://localhost:5173';
const only = argValue(process.argv, '--pose');
const outPath = argValue(process.argv, '--out');
const doVerify = process.argv.includes('--verify');
const gpuCount = process.argv.includes('--gpu-count');
const doDustFloor = process.argv.includes('--dust-floor-error');
const parseFloors = (flag: string, dflt: number[]): number[] =>
  argValue(process.argv, flag)?.split(',').map(Number) ?? dflt;
const floors = parseFloors('--floors', [1e-4, 1e-3, 1e-2]);
const dustFloors = parseFloors('--dust-floors', [1e-4, 1e-3, 1e-2]);
const poses = FIELD_PERF_POSES.filter(
  (p) => only === undefined || only.split(',').includes(p.name),
);

const decode = (b64: string): Float32Array => {
  const buf = Buffer.from(b64, 'base64');
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4).slice();
};

/** Browser phase only: the records once, then headers and draws per pose. */
async function collect(): Promise<FieldCensusRaw> {
  const browser = await launchChromium();
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1400, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    await page.addInitScript(INIT_SCRIPT);
    await page.goto(`${url}/?probeReadback`);
    await page.waitForFunction('window.__probeEngine != null', null, { timeout: 60_000 });
    await page.waitForTimeout(4000);
    const evalPose = (pose: object, gpu: boolean): Promise<FieldCensusPoseCapture> =>
      page.evaluate(`(${POSE_BODY})(${JSON.stringify({ pose, base: BASE, gpuCount: gpu })})`);
    await evalPose(poses[0]!.pose, false);
    const rec: FieldCensusRecords = await page.evaluate(`(${RECORDS_BODY})()`);
    const out: FieldCensusRaw = { rec, poses: {} };
    for (const { name, pose } of poses) out.poses[name] = await evalPose(pose, gpuCount);
    return out;
  } finally {
    await browser.close();
  }
}

const rawPath = argValue(process.argv, '--raw');
let raw: FieldCensusRaw;
if (rawPath && existsSync(rawPath))
  raw = JSON.parse(readFileSync(rawPath, 'utf8')) as FieldCensusRaw;
else {
  raw = await collect();
  if (rawPath) writeFileSync(rawPath, JSON.stringify(raw));
}
if (process.argv.includes('--collect-only')) process.exit(0);

{
  const rec = raw.rec;
  const emission = decode(rec.emission);
  const dust = decode(rec.dust);
  const hii = decode(rec.hii);
  console.error(
    'counts',
    rec.counts,
    'segments',
    rec.segs,
    'arm',
    rec.arm,
    'spur',
    rec.spur,
    'renorm',
    rec.renorm,
  );

  const inRange = (i: number, s: { offset: number; count: number } | null): boolean =>
    s !== null && i >= s.offset && i < s.offset + s.count;
  const emissionScale = (i: number): number =>
    inRange(i, rec.arm) ? rec.renorm.arm : inRange(i, rec.spur) ? rec.renorm.spur : 1;

  const result: Record<string, unknown> = {
    floors,
    dustFloors,
    counts: rec.counts,
    segs: rec.segs,
    poses: {},
  };
  for (const { name } of poses) {
    const d = raw.poses[name];
    if (!d) continue;
    const fieldHdr = hdrOf(d.headers['galaxy:fieldUniforms']!);
    const dustH = d.headers['galaxy:fieldUniforms']![25]!;
    const aspect = (fieldHdr.tr - fieldHdr.tl) / (fieldHdr.tu - fieldHdr.td);
    const dustHdr = hdrOf(d.headers['galaxy:fieldUniforms']!, [Math.round(dustH * aspect), dustH]);
    const tiers: Record<string, FieldCensusTierTotals> = {};
    const em = { hii: false, emission: true, adaptive: true, floors, ampScale: emissionScale };
    tiers.field = census(emission, 0, rec.counts.emission, fieldHdr, em);
    if (rec.arm) tiers['field:arm'] = census(emission, rec.arm.offset, rec.arm.count, fieldHdr, em);
    if (rec.spur)
      tiers['field:spur'] = census(emission, rec.spur.offset, rec.spur.count, fieldHdr, em);
    tiers.dustMap = census(dust, 0, rec.counts.dust, dustHdr, {
      hii: false,
      emission: false,
      adaptive: false,
      floors: dustFloors,
      ampScale: () => rec.renorm.dust,
    });
    for (const seg of rec.segs) {
      const kind = seg.label.replace('hii:', '');
      const raw = d.headers[`galaxy:hiiTierUniforms:${kind}`] ?? d.headers['galaxy:hiiUniforms'];
      if (!raw || seg.count === 0) continue;
      tiers[kind] = census(hii, seg.first, seg.count, hdrOf(raw), {
        hii: true,
        emission: true,
        adaptive: true,
        floors,
        ampScale: () => 1,
      });
    }
    const poseOut: Record<string, unknown> = { tiers, draws: d.draws, gpu: d.gpu, targets: {} };
    (poseOut.targets as Record<string, number[]>).field = [fieldHdr.W, fieldHdr.H];
    (poseOut.targets as Record<string, number[]>).dustMap = [dustHdr.W, dustHdr.H];
    if (doVerify) {
      poseOut.verify = {
        field: verify(emission, 0, rec.counts.emission, fieldHdr, false),
        dustMap: verify(dust, 0, rec.counts.dust, dustHdr, false),
      };
      console.error(name, 'verify', JSON.stringify(poseOut.verify));
    }
    if (doDustFloor) {
      poseOut.dustFloorError = dustFloorError(
        dust,
        rec.counts.dust,
        dustHdr,
        rec.renorm.dust,
        dustFloors,
      );
      console.error(name, 'dust floor', JSON.stringify(poseOut.dustFloorError));
    }
    (result.poses as Record<string, unknown>)[name] = poseOut;

    const k = (x: number): string =>
      x >= 1e6 ? `${(x / 1e6).toFixed(2)}M` : x >= 1e3 ? `${(x / 1e3).toFixed(1)}k` : x.toFixed(0);
    console.log(
      `\n== ${name} ==  draws ${JSON.stringify(d.draws)}${d.gpu ? `  gpu ${JSON.stringify(d.gpu)}` : ''}`,
    );
    console.table(
      Object.fromEntries(
        Object.entries(tiers).map(([t, a]) => [
          t,
          {
            inst: a.instances,
            dead: a.dead,
            behind: a.cls.behind,
            angular: a.cls.angular,
            nearfade: a.cls.nearfade,
            floor: a.cls.floor,
            empty: a.cls.empty,
            fullscr: a.cls.fullscreen,
            quad: a.cls.quad,
            live: a.survivorsNow,
            'raster full': k(a.rasterFullscreen),
            'raster quad': k(a.rasterQuad),
            'pass(shader)': k(a.passLine),
            'pass(fwd)': k(a.passFwd),
            T1: k(a.t1),
            T2: k(a.t2),
            ...Object.fromEntries(
              a.t3.map((f) => [
                `T3@${f.floor}`,
                `${k(f.raster)}/${k(f.pass)} -${(f.lightDropped * 100).toFixed(2)}%`,
              ]),
            ),
            's>=4 now/T2': `${((a.smooth.now4 / Math.max(a.rasterFullscreen + a.rasterQuad, 1)) * 100).toFixed(0)}%/${((a.smooth.t24 / Math.max(a.t2, 1)) * 100).toFixed(0)}%`,
            's>=8 now/T2': `${((a.smooth.now8 / Math.max(a.rasterFullscreen + a.rasterQuad, 1)) * 100).toFixed(0)}%/${((a.smooth.t28 / Math.max(a.t2, 1)) * 100).toFixed(0)}%`,
          },
        ]),
      ),
    );
    console.table(
      Object.fromEntries(
        Object.entries(tiers).map(([t, a]) => [
          t,
          Object.fromEntries(Object.entries(a.peakPct).map(([p, x]) => [p, x.toExponential(2)])),
        ]),
      ),
    );
  }
  if (outPath) writeFileSync(outPath, JSON.stringify(result, null, 1));
}
