/**
 * A line-for-line TS port of `shaders/lib/extinction.wesl`'s pack and decode, for GPU-free
 * tests. It mirrors the WGSL, so a change to one side needs the same change here.
 */
import {
  EXTINCTION_SLICE_EDGES_PC,
  EXTINCTION_TAU_MAX_COLUMN,
  EXTINCTION_TAU_MAX_SLICE,
} from '../../../src/data/rendering/extinctionSlices.constants';

type Texel = [number, number, number, number];

const SLICE_CODE_MAX = 255;
const COLUMN_CODE_MAX = 65535;

const encode = (tau: number, tauMax: number, codeMax: number, dither: number): number =>
  Math.min(
    Math.max(Math.floor((codeMax * Math.log1p(tau)) / Math.log1p(tauMax) + dither + 0.5), 0),
    codeMax,
  );

const decode = (code: number, tauMax: number, codeMax: number): number =>
  Math.expm1((code * Math.log1p(tauMax)) / codeMax);

export function extinctionPack(taus: readonly number[], column: number, dither: number): Texel {
  const words: Texel = [0, 0, 0, 0];
  taus.forEach((tau, slice) => {
    const code = encode(tau, EXTINCTION_TAU_MAX_SLICE, SLICE_CODE_MAX, dither);
    words[slice >> 2] = (words[slice >> 2]! | (code << ((slice & 3) * 8))) >>> 0;
  });
  const columnCode = encode(column, EXTINCTION_TAU_MAX_COLUMN, COLUMN_CODE_MAX, 0);
  words[3] = (words[3] | (columnCode << 16)) >>> 0;
  return words;
}

export function extinctionTauSlice(texel: Texel, slice: number): number {
  const code = (texel[slice >> 2]! >>> ((slice & 3) * 8)) & 0xff;
  return decode(code, EXTINCTION_TAU_MAX_SLICE, SLICE_CODE_MAX);
}

export function extinctionTauColumn(texel: Texel): number {
  return decode(texel[3] >>> 16, EXTINCTION_TAU_MAX_COLUMN, COLUMN_CODE_MAX);
}

export type ExtinctionBracket = { near: number; blend: number };

// Edge 0 is the eye, 1..14 the slice edges, 15 the full column.
export function extinctionTauEdge(texel: Texel, edge: number): number {
  if (edge === 0) return 0;
  if (edge > EXTINCTION_SLICE_EDGES_PC.length) return extinctionTauColumn(texel);
  return extinctionTauSlice(texel, edge - 1);
}

export function extinctionBracket(eyeDistPc: number): ExtinctionBracket {
  const edges = EXTINCTION_SLICE_EDGES_PC;
  const count = edges.length;
  if (eyeDistPc >= edges[count - 1]!) return { near: count + 1, blend: 0 };
  if (eyeDistPc < edges[0]!) return { near: 0, blend: Math.max(eyeDistPc, 0) / edges[0]! };
  const logStep = Math.log(edges[1]! / edges[0]!);
  const slice = Math.min(Math.floor(Math.log(eyeDistPc / edges[0]!) / logStep), count - 2);
  const near = edges[slice]!;
  const far = edges[slice + 1]!;
  return { near: slice + 1, blend: Math.min(Math.max((eyeDistPc - near) / (far - near), 0), 1) };
}

export function extinctionTauIn(texel: Texel, bracket: ExtinctionBracket): number {
  const nearTau = extinctionTauEdge(texel, bracket.near);
  return nearTau + (extinctionTauEdge(texel, bracket.near + 1) - nearTau) * bracket.blend;
}

const f32 = Math.fround;

// EXTINCTION_LUMA's numerators over 65536.
export const EXTINCTION_LUMA_NUMERATORS = [13933, 46871, 4732] as const;

/** `extinctionDim` after the texel read, in f32: `[tint r, g, b, luma]`. */
export function extinctionDimOfTau(tau: number, kRgb: readonly number[]): Texel {
  const t = kRgb.map((k) => f32(Math.exp(f32(-tau * k))));
  const luma = t.reduce(
    (sum, channel, i) => f32(sum + f32(channel * f32(EXTINCTION_LUMA_NUMERATORS[i]! / 65536))),
    0,
  );
  return [f32(t[0]! / luma), f32(t[1]! / luma), f32(t[2]! / luma), luma];
}
