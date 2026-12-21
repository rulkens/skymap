/**
 * createRenderGraph — the HDR-accumulate → tonemap stage (same shape as
 * tools/flow-workbench's): it owns the shared `rgba16float` accum texture every
 * MCPM layer draws into and the fullscreen tonemap that resolves it to the
 * swap-chain. No layer clears: `clear()` opens the frame, then the chosen renderer
 * (`drawTrace` / `drawSplat` / `drawVolpath`), `drawGalaxyOverlay` and `drawBoxPreview`
 * (last, so its wireframe sits over the galaxy dots) load and blend one/one onto
 * it, in that order; a pass never registered here is silently never opened.
 * `accumView()` is a method: the texture is rebuilt on resize, so a cached view would dangle.
 */
import type { AgentBuffers } from '../../@types/sim/AgentBuffers';
import type { GizmoHandleId } from '../../@types/gizmo/GizmoHandleId';
import type { GridBox } from '../../@types/grid/GridBox';
import { createBoxPreviewPass, type BoxPreviewPass } from './passes/boxPreviewPass';
import type { GalaxyOverlayOptions, GalaxyOverlayPass } from './passes/galaxyOverlayPass';
import { createGalaxyOverlayPass } from './passes/galaxyOverlayPass';
import { reducedTraceSize } from './reducedTraceSize';
import type { SplatPass, SplatView } from './passes/splatPass';
import { createSplatPass } from './passes/splatPass';
import type { TracePass, TraceSource, TraceView } from './passes/tracePass';
import { createTracePass } from './passes/tracePass';
import type { VolpathParams, VolpathPass } from './passes/volpathPass';
import { createVolpathPass } from './passes/volpathPass';
import type { McpmCameraView } from '../../@types/render/camera/McpmCameraView';
import { bindGroupLayout } from '../../../shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../shared/src/services/gpu/pipelines/renderPipeline';
import { BLIT_LAYOUT, blitPipeline } from './renderGraphPipelines';
import { TRACE_UPSAMPLE_LAYOUT, traceUpsamplePipeline } from './traceUpsamplePipeline';
import { LAYER_BLEND } from './layerBlend.constant';
import { OVERLAY_BLEND } from './overlayBlend.constant';
import type { RenderGraph } from '../../@types/render/RenderGraph';

const HDR_FORMAT: GPUTextureFormat = 'rgba16float';

export async function createRenderGraph(
  device: GPUDevice,
  swapFormat: GPUTextureFormat,
): Promise<RenderGraph> {
  // The trace-preview upsample (drawTracePass, divisor > 1) is built eagerly with the rest:
  // it needs no harness to compile, so a broken traceUpsample.wesl fails at boot rather than
  // the first time someone raises the divisor slider. The box preview is eager for the same
  // reason (a broken boxLines.wesl fails at boot, not on the first grid-box drag); this is
  // about ONE graph's construction — watchSceneSaga rebuilds the whole graph per harness.
  const [blitPipe, upsamplePipe, boxPreviewPass] = await Promise.all([
    renderPipeline(device, blitPipeline(swapFormat)),
    renderPipeline(device, traceUpsamplePipeline('mcpm-trace-upsample', HDR_FORMAT, LAYER_BLEND)),
    createBoxPreviewPass({ device, targetFormat: HDR_FORMAT, blend: OVERLAY_BLEND }),
  ]);
  const blitLayout = bindGroupLayout(device, BLIT_LAYOUT);
  const traceUpsampleLayout = bindGroupLayout(device, TRACE_UPSAMPLE_LAYOUT);

  const blitSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  // 16 bytes: exposure (f32 @0) + contrast (f32 @4) + 8 bytes pad to the
  // minimum uniform-buffer alignment.
  const blitUniform = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const traceUpsampleSampler = device.createSampler({
    label: 'mcpm-trace-upsample-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  let curWidth = 0;
  let curHeight = 0;
  let accumTex: GPUTexture | null = null;
  let accumTexView: GPUTextureView | null = null;
  let blitBindGroup: GPUBindGroup | null = null;
  let tracePass: TracePass | null = null;
  // The packed-preview pass: built by attachPreviewTrace over the packed-cube buffer,
  // disposed on toggle-off/staleness (disposePreviewTrace) or with the graph — never
  // drawn in the same frame as `tracePass`.
  let previewTracePass: TracePass | null = null;
  let volpathPass: VolpathPass | null = null;
  let splatPass: SplatPass | null = null;
  let galaxyOverlayPass: GalaxyOverlayPass | null = null;
  // An attach*() still compiling when the graph is disposed must free what it builds.
  let disposed = false;
  // The shared offscreen trace target (drawTracePass, divisor > 1) — one texture reused
  // by whichever pass draws this frame (the live trace or the packed preview). `reducedDivisor` starts at 0 (not 1) so the FIRST divisor-1 frame
  // still skips allocating it — the lazy check in drawTracePass below never runs for
  // divisor <= 1, so this trio only ever gets built once something actually needs it.
  let reducedTex: GPUTexture | null = null;
  let reducedView: GPUTextureView | null = null;
  let reducedWidth = 0;
  let reducedHeight = 0;
  let reducedDivisor = 0;
  let traceUpsampleBindGroup: GPUBindGroup | null = null;

  function resize(width: number, height: number): void {
    // No-op on an unchanged drawable size — recreating the texture every frame
    // would thrash GPU memory and invalidate the bind group needlessly.
    if (width === curWidth && height === curHeight && accumTex) return;
    curWidth = width;
    curHeight = height;
    // The splat's accumulation buffer is one u32 per pixel, so it follows the drawable
    // too — a stale one indexes past its own end on the first larger frame.
    splatPass?.resize(width, height);

    accumTex?.destroy();
    accumTex = device.createTexture({
      size: [width, height],
      format: HDR_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    accumTexView = accumTex.createView();

    blitBindGroup = device.createBindGroup({
      layout: blitLayout,
      entries: [
        { binding: 0, resource: accumTexView },
        { binding: 1, resource: blitSampler },
        { binding: 2, resource: { buffer: blitUniform } },
      ],
    });
  }

  function accumView(): GPUTextureView {
    if (!accumTexView) {
      throw new Error('RenderGraph.accumView: call resize() before requesting the accum view');
    }
    return accumTexView;
  }

  function clear(encoder: GPUCommandEncoder): void {
    const pass = encoder.beginRenderPass({
      label: 'mcpm-accum-clear',
      colorAttachments: [
        {
          view: accumView(),
          loadOp: 'clear',
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          storeOp: 'store',
        },
      ],
    });
    pass.end();
  }

  // Each attach builds the replacement first and swaps after: the old pass keeps drawing
  // while the new compile runs, and a graph disposed meanwhile frees the newcomer.
  async function attachTrace(source: TraceSource): Promise<void> {
    const next = await createTracePass({
      device,
      targetFormat: HDR_FORMAT,
      blend: LAYER_BLEND,
      source,
    });
    if (disposed) {
      next.dispose();
      return;
    }
    tracePass?.dispose();
    tracePass = next;
  }

  function drawTrace(encoder: GPUCommandEncoder, view: TraceView, divisor: number): void {
    if (!tracePass) {
      throw new Error('RenderGraph.drawTrace: call attachTrace() before drawing the raymarch');
    }
    drawTracePass(encoder, tracePass, view, divisor);
  }

  /** (Re)build the shared reduced target iff its size or divisor changed since last call —
   * see the module-scope `reduced*` vars above for why this is lazy, not resize()-driven. */
  function ensureReducedTraceTarget(divisor: number): void {
    const { width, height } = reducedTraceSize(curWidth, curHeight, divisor);
    if (
      width === reducedWidth &&
      height === reducedHeight &&
      divisor === reducedDivisor &&
      reducedTex
    ) {
      return;
    }
    reducedWidth = width;
    reducedHeight = height;
    reducedDivisor = divisor;

    reducedTex?.destroy();
    reducedTex = device.createTexture({
      label: 'mcpm-trace-reduced',
      size: { width, height },
      format: HDR_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    reducedView = reducedTex.createView();
    traceUpsampleBindGroup = device.createBindGroup({
      label: 'mcpm-trace-upsample',
      layout: traceUpsampleLayout,
      entries: [
        { binding: 0, resource: reducedView },
        { binding: 1, resource: traceUpsampleSampler },
      ],
    });
  }

  function drawTracePass(
    encoder: GPUCommandEncoder,
    pass: TracePass,
    view: TraceView,
    divisor: number,
  ): void {
    if (divisor <= 1) {
      pass.draw(encoder, accumView(), view);
      return;
    }
    // resize() runs before any layer draws each frame (Viewport's frame()), so
    // curWidth/curHeight are already this frame's drawable — safe to size off here
    // rather than threading divisor through resize() itself, which every OTHER layer
    // (splat, galaxy overlay, volpath) has no use for.
    ensureReducedTraceTarget(divisor);
    if (!reducedView || !traceUpsampleBindGroup) {
      throw new Error('RenderGraph.drawTracePass: reduced target was not built');
    }
    // Cleared every frame it's used (unlike accumView(), which the graph clears once):
    // an untouched texel must contribute nothing to the upsample's additive blend below.
    const reducedClear = encoder.beginRenderPass({
      label: 'mcpm-trace-reduced-clear',
      colorAttachments: [
        {
          view: reducedView,
          loadOp: 'clear',
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          storeOp: 'store',
        },
      ],
    });
    reducedClear.end();
    pass.draw(encoder, reducedView, view);

    const upsample = encoder.beginRenderPass({
      label: 'mcpm-trace-upsample',
      colorAttachments: [{ view: accumView(), loadOp: 'load', storeOp: 'store' }],
    });
    upsample.setPipeline(upsamplePipe);
    upsample.setBindGroup(0, traceUpsampleBindGroup);
    upsample.draw(3);
    upsample.end();
  }

  async function attachPreviewTrace(source: TraceSource): Promise<void> {
    const next = await createTracePass({
      device,
      targetFormat: HDR_FORMAT,
      blend: LAYER_BLEND,
      source,
    });
    if (disposed) {
      next.dispose();
      return;
    }
    previewTracePass?.dispose();
    previewTracePass = next;
  }

  function hasPreviewTrace(): boolean {
    return previewTracePass !== null;
  }

  function drawPreviewTrace(encoder: GPUCommandEncoder, view: TraceView, divisor: number): void {
    if (!previewTracePass) {
      throw new Error(
        'RenderGraph.drawPreviewTrace: call attachPreviewTrace() before drawing the preview',
      );
    }
    drawTracePass(encoder, previewTracePass, view, divisor);
  }

  function disposePreviewTrace(): void {
    previewTracePass?.dispose();
    previewTracePass = null;
  }

  async function attachVolpath(source: TraceSource): Promise<void> {
    const next = await createVolpathPass({
      device,
      targetFormat: HDR_FORMAT,
      blend: LAYER_BLEND,
      source,
    });
    if (disposed) {
      next.dispose();
      return;
    }
    volpathPass?.dispose();
    volpathPass = next;
  }

  function drawVolpath(
    encoder: GPUCommandEncoder,
    view: McpmCameraView,
    params: VolpathParams,
    divisor: number,
  ): void {
    if (!volpathPass) {
      throw new Error('RenderGraph.drawVolpath: call attachVolpath() before drawing');
    }
    volpathPass.draw(encoder, accumView(), view, params, divisor);
  }

  function resetVolpath(): void {
    volpathPass?.reset();
  }

  async function attachAgents(
    agents: AgentBuffers,
    overlayAgents: AgentBuffers,
    box: GridBox,
  ): Promise<void> {
    const shared = { device, targetFormat: HDR_FORMAT, blend: LAYER_BLEND, box };
    const [nextSplat, nextOverlay] = await Promise.all([
      createSplatPass({ ...shared, agents }),
      createGalaxyOverlayPass({ ...shared, agents: overlayAgents }),
    ]);
    if (disposed) {
      nextSplat.dispose();
      nextOverlay.dispose();
      return;
    }
    splatPass?.dispose();
    galaxyOverlayPass?.dispose();
    splatPass = nextSplat;
    galaxyOverlayPass = nextOverlay;
    // A pass attached after the first resize would otherwise never be sized: resize()
    // returns early once the drawable stops changing, which is the steady state.
    if (curWidth > 0) splatPass.resize(curWidth, curHeight);
  }

  function drawSplat(encoder: GPUCommandEncoder, view: SplatView): void {
    if (!splatPass) {
      throw new Error('RenderGraph.drawSplat: call attachAgents() before splatting');
    }
    splatPass.draw(encoder, accumView(), view);
  }

  function drawGalaxyOverlay(
    encoder: GPUCommandEncoder,
    view: McpmCameraView,
    options: GalaxyOverlayOptions,
  ): void {
    if (!galaxyOverlayPass) {
      throw new Error('RenderGraph.drawGalaxyOverlay: call attachAgents() before drawing');
    }
    galaxyOverlayPass.draw(encoder, accumView(), view, options);
  }

  function drawBoxPreview(
    encoder: GPUCommandEncoder,
    view: McpmCameraView,
    builtBox: GridBox,
    pendingBox: GridBox,
    hoverHandle: GizmoHandleId | null,
    activeHandle: GizmoHandleId | null,
  ): void {
    boxPreviewPass.draw(
      encoder,
      accumView(),
      view,
      builtBox,
      pendingBox,
      hoverHandle,
      activeHandle,
    );
  }

  function tonemap(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    exposure: number,
    contrast: number,
  ): void {
    if (!blitBindGroup) {
      throw new Error('RenderGraph.tonemap: call resize() before tonemapping');
    }
    device.queue.writeBuffer(blitUniform, 0, new Float32Array([exposure, contrast]));
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: target,
          loadOp: 'clear',
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          storeOp: 'store',
        },
      ],
    });
    pass.setPipeline(blitPipe);
    pass.setBindGroup(0, blitBindGroup);
    pass.draw(3);
    pass.end();
  }

  function dispose(): void {
    disposed = true;
    tracePass?.dispose();
    tracePass = null;
    disposePreviewTrace();
    volpathPass?.dispose();
    volpathPass = null;
    splatPass?.dispose();
    splatPass = null;
    galaxyOverlayPass?.dispose();
    galaxyOverlayPass = null;
    boxPreviewPass.dispose();
    accumTex?.destroy();
    accumTex = null;
    accumTexView = null;
    blitBindGroup = null;
    blitUniform.destroy();
    reducedTex?.destroy();
    reducedTex = null;
    reducedView = null;
    reducedWidth = 0;
    reducedHeight = 0;
    reducedDivisor = 0;
    traceUpsampleBindGroup = null;
  }

  return {
    hdrFormat: HDR_FORMAT,
    accumView,
    resize,
    clear,
    attachTrace,
    drawTrace,
    drawTracePass,
    attachPreviewTrace,
    hasPreviewTrace,
    drawPreviewTrace,
    disposePreviewTrace,
    attachVolpath,
    drawVolpath,
    resetVolpath,
    attachAgents,
    drawSplat,
    drawGalaxyOverlay,
    drawBoxPreview,
    tonemap,
    dispose,
  };
}
