/**
 * createBandPreviewRenderer — the Fluid debug view's strip: one stage of the baked band laid
 * flat along the bottom of the view, for tuning the bake by eye (`shaders/aurora/bandPreview/`).
 * It draws from a band it does not own: `setBand` must be told before the owner frees one.
 *
 * Uniform block = `Preview` in `bandPreview/io.wesl`, 576 bytes. Float offsets: 0 viewportPx ·
 * 2 size · 4 stageCount, pickedStage, follows, swing · 8 activity, cellKm, stripWidthPx,
 * pixelRatio · 12 vortexCount (u32), pointCount (u32) · 14 zoom, pan · 16 vortices[32], four
 * floats each.
 */

import fragmentLinesCode from '../../../../services/gpu/shaders/aurora/bandPreview/fragmentLines.wesl?static';
import fragmentStripCode from '../../../../services/gpu/shaders/aurora/bandPreview/fragmentStrip.wesl?static';
import vertexLinesCode from '../../../../services/gpu/shaders/aurora/bandPreview/vertexLines.wesl?static';
import vertexStripCode from '../../../../services/gpu/shaders/aurora/bandPreview/vertexStrip.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../services/gpu/lib/blendStates';
import type { BandPreviewRenderer } from '../@types/BandPreviewRenderer';
import { BAND_CELL_KM } from '../data/auroraBand.constants';

const UNIFORM_BYTES = 576;
/** The lines as seeded, dim, under the lines of the stage shown. `LineSet` in `io.wesl`:
 *  rgb, then the stage drawn (negative: the one shown). */
const LINE_SETS = [
  [0.09, 0.09, 0.11, 0],
  [0.34, 0.33, 0.27, -1],
] as const;

export function createBandPreviewRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): BandPreviewRenderer {
  const module = (code: string, name: string): GPUShaderModule =>
    createShaderModuleWithDevLog(device, code, `aurora.bandPreview.${name}`);
  const strip = device.createRenderPipeline({
    label: 'aurora-band-preview-strip',
    layout: 'auto',
    vertex: { module: module(vertexStripCode, 'vertexStrip'), entryPoint: 'vs' },
    fragment: {
      module: module(fragmentStripCode, 'fragmentStrip'),
      entryPoint: 'fs',
      targets: [{ format: targetFormat }],
    },
  });
  const lines = device.createRenderPipeline({
    label: 'aurora-band-preview-lines',
    layout: 'auto',
    vertex: { module: module(vertexLinesCode, 'vertexLines'), entryPoint: 'vs' },
    fragment: {
      module: module(fragmentLinesCode, 'fragmentLines'),
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
  });
  const sampler = device.createSampler({
    label: 'aurora-band-preview-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'repeat',
  });
  const uniformData = new ArrayBuffer(UNIFORM_BYTES);
  const floats = new Float32Array(uniformData);
  const counts = new Uint32Array(uniformData);
  const uniformBuffer = device.createBuffer({
    label: 'aurora-band-preview-uniforms',
    size: UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const lineBuffers = LINE_SETS.map((set, index) => {
    const buffer = device.createBuffer({
      label: `aurora-band-preview-line-set-${index}`,
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, new Float32Array(set));
    return buffer;
  });

  let held: {
    readonly segments: number;
    /** The band's width over its length. */
    readonly aspect: number;
    readonly stripGroup: GPUBindGroup;
    readonly lineGroups: readonly GPUBindGroup[];
  } | null = null;

  return {
    setBand(band) {
      held = null;
      floats.fill(0);
      if (band === null) return;
      floats.set(band.size.slice(0, 2), 2);
      floats[4] = band.size[2];
      floats[9] = BAND_CELL_KM;
      counts[12] = band.vortices.length / 4;
      counts[13] = band.pointCount;
      floats.set(band.vortices, 16);
      held = {
        segments: band.pointCount - 1,
        aspect: band.size[1] / band.size[0],
        stripGroup: device.createBindGroup({
          label: 'aurora-band-preview-strip-bg',
          layout: strip.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: uniformBuffer } },
            { binding: 1, resource: band.footprint.createView() },
            { binding: 2, resource: sampler },
          ],
        }),
        lineGroups: lineBuffers.map((buffer, index) =>
          device.createBindGroup({
            label: `aurora-band-preview-lines-bg-${index}`,
            layout: lines.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: { buffer: uniformBuffer } },
              { binding: 3, resource: { buffer: band.linePoints } },
              { binding: 4, resource: { buffer: band.lineAttributes } },
              { binding: 5, resource: { buffer } },
            ],
          }),
        ),
      };
    },
    draw(pass, frame) {
      if (held === null) return;
      floats.set(frame.viewportPx, 0);
      floats[5] = frame.stage;
      floats[6] = frame.follows ? 1 : 0;
      floats[7] = frame.swing;
      floats[8] = frame.activity;
      floats[10] = frame.stripWidthPx;
      floats[11] = frame.pixelRatio;
      floats[14] = frame.zoom;
      floats[15] = frame.pan;
      device.queue.writeBuffer(uniformBuffer, 0, uniformData);
      pass.setPipeline(strip);
      pass.setBindGroup(0, held.stripGroup);
      pass.draw(6);
      // The lines' copies round the periodic axis run past the strip's ends: cut them there.
      const [widthPx, heightPx] = frame.viewportPx;
      const stripWidth = Math.min(widthPx, Math.round(frame.stripWidthPx));
      const stripHeight = Math.min(heightPx, Math.ceil(stripWidth * held.aspect * frame.zoom));
      pass.setScissorRect(0, heightPx - stripHeight, stripWidth, stripHeight);
      pass.setPipeline(lines);
      for (const group of held.lineGroups) {
        pass.setBindGroup(0, group);
        // Two instances per segment: `vertexLines.wesl`.
        pass.draw(6, held.segments * 2);
      }
      pass.setScissorRect(0, 0, widthPx, heightPx);
    },
    destroy() {
      held = null;
      uniformBuffer.destroy();
      for (const buffer of lineBuffers) buffer.destroy();
    },
  };
}
