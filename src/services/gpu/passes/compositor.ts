/**
 * compositor — the single 'merge one offscreen texture into a target'
 * primitive: HDR → swap chain with tone-mapping (blend 'replace', tone set),
 * a foreground layer OVER the swap (blend 'over', tone null), an additive
 * field contribution → HDR (blend 'additive', tone null). Only the hdr→swap
 * tone-map draw takes a tone, and with it the film variant. Every (blend, film,
 * dst format) pipeline compiles at creation, so `draw` only looks keys up.
 *
 * Each WGSL tone curve has a JS twin below, matching `lib/tonemap.wesl`
 * byte-for-byte so `tests/services/gpu/passes/toneMap.test.ts` catches a
 * shader regression without WebGPU: change one, change the other.
 */

import { clampExposure } from '../../../utils/tonemap/clampExposure';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  COMPOSITE_BLENDS,
  COMPOSITOR_LAYOUT,
  compositorKey,
  compositorPipeline,
} from './compositorPipelines';
import { REINHARD_WHITEPOINT, ASINH_SOFTNESS } from '../../../data/toneMapCurve';
import type { Compositor } from '../../../@types/rendering/Compositor';
import type { CompositeBlend } from '../../../@types/rendering/CompositeBlend';
import type { ToneMap } from '../../../@types/rendering/ToneMap';
import type { Renderer } from '../../../@types/rendering/Renderer';

// ─── JS-mirror tone-map curves ────────────────────────────────────────────
//
// JS-mirrors of every WGSL curve in `lib/tonemap.wesl`.  Kept
// by-hand-in-sync so the unit tests catch shader regressions before they
// ship.

export function linearClamp(c: number, exposure: number): number {
  return Math.max(0, Math.min(1, c * exposure));
}

export function reinhardExtended(
  c: number,
  exposure: number,
  whitepoint: number = REINHARD_WHITEPOINT,
): number {
  const x = c * exposure;
  const wsq = whitepoint * whitepoint;
  // The classic Reinhard-extended formula c·(1 + c/W²) / (1 + c) reaches
  // exactly 1.0 at the whitepoint; *above* the whitepoint it grows
  // unboundedly toward c/W² (~6.25 at c=100, W=4).  We clamp for safety
  // so a runaway peak doesn't produce a supersaturated swap-chain pixel
  // which (depending on the platform's `bgra8unorm` clipping behaviour)
  // can end up as a flat white tile rather than a smooth roll-off.
  const y = (x * (1 + x / wsq)) / (1 + x);
  return Math.max(0, Math.min(1, y));
}

export function asinhStretch(
  c: number,
  exposure: number,
  softness: number = ASINH_SOFTNESS,
): number {
  const x = c * exposure;
  // The Lupton formula `asinh(k·c) / asinh(k)` reaches 1.0 at c=1; for
  // c>1 it grows logarithmically (slowly, but unbounded).  Clamp so a
  // bright outlier doesn't produce a >1 swap-chain value — same safety
  // contract as every other curve here.
  return Math.max(0, Math.min(1, Math.asinh(softness * x) / Math.asinh(softness)));
}

export function gamma2(c: number, exposure: number): number {
  return Math.sqrt(Math.max(0, Math.min(1, c * exposure)));
}

export function acesFilmic(c: number, exposure: number): number {
  // Narkowicz 2015 closed-form ACES approximation.
  const x = c * exposure;
  const a = 2.51;
  const b = 0.03;
  const d = 2.43;
  const e = 0.59;
  const f = 0.14;
  return Math.max(0, Math.min(1, (x * (a * x + b)) / (x * (d * x + e) + f)));
}

/**
 * createCompositor — build the unified composite primitive.
 *
 * A blend does not imply a single format — `over` can target the swap chain
 * OR the HDR buffer — so the dst format rides per draw. `formats` must cover
 * every format a draw can name: a miss throws rather than compiling mid-frame.
 */
export async function createCompositor(init: {
  device: GPUDevice;
  formats: readonly GPUTextureFormat[];
}): Promise<Compositor> {
  const { device, formats } = init;

  // Nearest: source and dst are the same size, so the composite must stay a 1:1 copy.
  const sampler = device.createSampler({
    label: 'compositor-sampler',
    magFilter: 'nearest',
    minFilter: 'nearest',
  });

  // The film variant's aberration and softness taps land between texels. Both
  // variants bind it: one layout, and an unused binding costs nothing.
  const linearSampler = device.createSampler({
    label: 'compositor-linear-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const layout = bindGroupLayout(device, COMPOSITOR_LAYOUT);

  // Each entry owns its uniform buffer: one shared buffer would let a later
  // draw's `writeBuffer` land before an earlier draw reads it at submit.
  // That holds per key, not per draw: a key drawn twice in one frame would
  // need a per-draw ring of buffers first (every caller today draws each key
  // at most once).
  const UNIFORM_BYTES = 80;
  const keys = (Object.keys(COMPOSITE_BLENDS) as CompositeBlend[]).flatMap((blend) =>
    formats.flatMap((format) =>
      [false, true].map((film) => ({
        key: compositorKey(blend, format, film),
        blend,
        format,
        film,
      })),
    ),
  );
  const built = await Promise.all(
    keys.map(({ blend, format, film }) =>
      renderPipeline(device, compositorPipeline(blend, format, film)),
    ),
  );
  const cache = new Map<string, { pipeline: GPURenderPipeline; uniformBuffer: GPUBuffer }>(
    keys.map(({ key }, i) => [
      key,
      {
        pipeline: built[i]!,
        uniformBuffer: device.createBuffer({
          label: `compositor-uniform-${key}`,
          size: UNIFORM_BYTES,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        }),
      },
    ]),
  );

  // Mixed f32/u32 lanes over one scratch buffer, laid out per
  // `shaders/compositor/io.wesl`'s `CompositorUniforms` table: 20 lanes.
  const uniformBytes = new ArrayBuffer(UNIFORM_BYTES);
  const uniformF32 = new Float32Array(uniformBytes);
  const uniformU32 = new Uint32Array(uniformBytes);

  function entryFor(
    blend: CompositeBlend,
    dstFormat: GPUTextureFormat,
    film: boolean,
  ): { pipeline: GPURenderPipeline; uniformBuffer: GPUBuffer } {
    const key = compositorKey(blend, dstFormat, film);
    const entry = cache.get(key);
    if (!entry) throw new Error(`compositor: no prewarmed pipeline for ${key}`);
    return entry;
  }

  const compositor: Compositor = {
    label: 'compositor',
    draw(
      pass: GPURenderPassEncoder,
      src: GPUTextureView,
      blend: CompositeBlend,
      tone: ToneMap | null,
      dstFormat: GPUTextureFormat,
    ): void {
      const film = tone?.film ?? null;
      const entry = entryFor(blend, dstFormat, film !== null);

      if (tone) {
        // Clamp at point of use: the store holds raw intent, this pass
        // owns the HDR-buffer / black-frame limits (see clampExposure).
        uniformF32[0] = clampExposure(tone.exposure);
        uniformF32[1] = REINHARD_WHITEPOINT * REINHARD_WHITEPOINT;
        uniformF32[2] = ASINH_SOFTNESS;
        uniformU32[3] = tone.curve >>> 0;
        uniformU32[4] = 1;
        // 0 unless the caller opted a swap chain into HDR (`renderFrame` only
        // sets these non-zero when `hdrActiveOf(ctx.renderTargets)` is true).
        uniformF32[6] = tone.hdrKnee;
        uniformF32[7] = tone.hdrHeadroom;
      } else {
        // No tone-map: exposure 1.0, curve params zeroed, toneEnabled 0.
        // The fragment takes the raw pass-through branch.
        uniformF32[0] = 1.0;
        uniformF32[1] = 0;
        uniformF32[2] = 0;
        uniformU32[3] = 0;
        uniformU32[4] = 0;
        uniformF32[6] = 0;
        uniformF32[7] = 0;
      }
      if (film) {
        const { grade } = film;
        uniformF32[8] = grade.contrast;
        uniformF32[9] = grade.lift;
        uniformF32[10] = grade.splitTone;
        uniformF32[11] = grade.grain;
        uniformF32[12] = grade.grainSizePx;
        uniformF32[13] = grade.vignette;
        uniformF32[14] = grade.chromaticPx;
        uniformF32[15] = grade.softnessPx;
        uniformF32[16] = grade.squeeze;
        uniformU32[17] = film.seed >>> 0;
      }
      // preserveAlpha comes from the blend table, NOT the caller — alpha
      // handling is a property of the blend mode.
      uniformU32[5] = COMPOSITE_BLENDS[blend].preserveAlpha;
      device.queue.writeBuffer(entry.uniformBuffer, 0, uniformBytes);

      // Bind group is rebuilt per draw because `src` is recreated on
      // resize — caching across resize would bind a destroyed view (same
      // rationale as additiveUpsample.ts). One alloc per draw is trivial
      // against the fullscreen blit it carries.
      const bindGroup = device.createBindGroup({
        label: `compositor-bg-${blend}`,
        layout,
        entries: [
          { binding: 0, resource: src },
          { binding: 1, resource: sampler },
          { binding: 2, resource: { buffer: entry.uniformBuffer } },
          { binding: 3, resource: linearSampler },
        ],
      });

      // No beginRenderPass here — the caller owns the pass (and its
      // timestampWrites). draw() only encodes into it.
      pass.setPipeline(entry.pipeline);
      pass.setBindGroup(0, bindGroup);
      // Three vertices, one instance — the covering triangle.
      pass.draw(3, 1, 0, 0);
    },
    destroy(): void {
      for (const { uniformBuffer } of cache.values()) {
        uniformBuffer.destroy();
      }
      cache.clear();
    },
  };

  compositor satisfies Renderer;
  return compositor;
}
