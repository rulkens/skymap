import { describe, it, expect, vi } from 'vitest';
import { drawLabels } from '../../../../../src/services/gpu/renderers/labels/render/draw/drawLabels';
import { uploadLabelRecords } from '../../../../../src/services/gpu/renderers/labels/utils/uploadLabelRecords';
import { ready } from '../../../../../src/services/gpu/ready';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { createLabelRenderer } from '../../../../../src/services/gpu/renderers/labels/render/labelRenderer';
import { parseFontMetrics } from '../../../../../src/services/gpu/labelLayout/fontMetrics';
import type { LoadedFontAtlases } from '../../../../../src/@types/rendering/LoadedFontAtlases';
import { LABEL_GLYPH_VERTEX_LAYOUT } from '../../../../../src/services/gpu/renderers/labels/render/layouts/labelGlyphVertexLayout';
import { LABEL_RECORD_WORDS } from '../../../../../src/data/labels/labelRecordLayout';
import { LABEL_TEXT_PX } from '../../../../../src/data/labels/labelTextPx';
import { STAGE_CAMERA, stageRecords } from '../../../../helpers/labels/labelStageFixture';
import type { OverlaySceneOcclusion } from '../../../../../src/@types/rendering/OverlaySceneOcclusion';
import VERTEX from '../../../../../src/services/gpu/shaders/labels/vertex.wesl?static';
import vsOccludeMaskCode from '../../../../../src/services/gpu/shaders/labels/vertexOccludeMask.wesl?static';
import fsOccludeMaskCode from '../../../../../src/services/gpu/shaders/labels/fragmentOccludeMask.wesl?static';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

// Minimal BMFont fixture: just the uppercase A (codepoint 65), enough for the
// factory to size its atlas.
const FIXTURE_METRICS = parseFontMetrics({
  pages: ['x.png'],
  common: { lineHeight: 50, base: 38, scaleW: 512, scaleH: 512 },
  info: { face: 'X', size: 42 },
  distanceField: { fieldType: 'msdf', distanceRange: 4 },
  chars: [
    {
      id: 65,
      x: 0,
      y: 0,
      width: 30,
      height: 40,
      xoffset: 0,
      yoffset: 0,
      xadvance: 25,
      page: 0,
      chnl: 15,
    },
  ],
});

// LoadedFontAtlases shape: one entry per registered FontId; bitmaps
// array stays empty so the renderer's GPU upload branch is skipped.
const FIXTURE_ATLASES: LoadedFontAtlases = {
  metricsByFont: { cormorant: FIXTURE_METRICS },
  bitmaps: [],
};

// The fake records the factory's descriptors; the upload word counts are not recorded, so the
// queue write is spied on.
async function build() {
  const writes: { label: string; words: number }[] = [];
  const uniforms: Float32Array[] = [];
  const device = fakeGpuDevice();
  const write = device.queue.writeBuffer.bind(device.queue);
  vi.spyOn(device.queue, 'writeBuffer').mockImplementation(
    (
      buffer: GPUBuffer,
      at: number,
      data: GPUAllowSharedBufferSource,
      from?: number,
      words?: number,
    ) => {
      if (buffer.label === 'label.uniforms') uniforms.push(new Float32Array(data as Float32Array));
      writes.push({ label: buffer.label, words: words ?? -1 });
      write(buffer, at, data, from, words);
    },
  );

  const renderer = createLabelRenderer(device, { targetFormat: 'rgba16float' });
  // What the executor does once the row's declaration is ready.
  await compiled(device, ...Object.values(renderer.pipelines));
  const view = ready(device, renderer)!;
  const { calls } = device;
  return {
    renderer,
    view,
    device,
    writes,
    uniforms,
    calls,
    renderPipelines: calls.createRenderPipelineAsync,
  };
}

const FIELDS = VERTEX.structs.RecordUniforms.uniform.fields;

describe('LabelRenderer set', () => {
  it('a rebuilt renderer uploads every record and glyph, whatever the dirty range', async () => {
    const records = stageRecords([
      { text: 'AA', position: [0, 0, -1] },
      { text: 'A', position: [0, 0, -1] },
    ]);
    // The director spent the range on the renderer this one replaces.
    records.dirtyFrom = records.dirtyTo;
    const { renderer, writes } = await build();
    const uploads = () => writes.splice(0).filter((w) => w.label !== 'label.uniforms');
    uploads();
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    expect(uploads()).toEqual([
      { label: 'label.glyphs', words: (3 * LABEL_GLYPH_VERTEX_LAYOUT[1].arrayStride) / 4 },
      { label: 'label.records', words: 2 * LABEL_RECORD_WORDS },
    ]);
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    expect(uploads()).toEqual([]);
    records.generation++;
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    expect(uploads()).toEqual([
      { label: 'label.glyphs', words: (3 * LABEL_GLYPH_VERTEX_LAYOUT[1].arrayStride) / 4 },
    ]);
  });
});

describe('LabelRenderer draw', () => {
  it.each([1, 2, 3])("clamps the drawn text to the CPU rect's px range at dpr %i", async (dpr) => {
    const records = stageRecords([{ text: 'A', position: [0, 0, -1] }]);
    const { renderer, view, uniforms, device } = await build();
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    const projection = { ...STAGE_CAMERA.output, pxScale: dpr };
    drawLabels(pass, view, records, { projection, hoveredPick: null, selectedPick: null });
    const sent = uniforms.at(-1)!;
    expect(sent[FIELDS.minTextPx!.offset / 4]).toBe(LABEL_TEXT_PX.min * dpr);
    expect(sent[FIELDS.maxTextPx!.offset / 4]).toBe(LABEL_TEXT_PX.max * dpr);
  });
});

describe('LabelRenderer font atlas', () => {
  // The engine starts drawing before the fonts land, and a swap-format rebuild makes a
  // renderer that has seen no upload yet.
  it('draws nothing before its first upload, and draws after it', async () => {
    const records = stageRecords([{ text: 'A', position: [0, 0, -1] }]);
    const { renderer, view, device } = await build();
    const draws = () => {
      const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
      drawLabels(pass, view, records, {
        projection: STAGE_CAMERA.output,
        hoveredPick: null,
        selectedPick: null,
      });
      return device.calls.passes.at(-1)!.commands.filter((c) => c.method === 'draw').length;
    };
    expect(draws()).toBe(0);
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    expect(draws()).toBeGreaterThan(0);
  });
});

describe('LabelRenderer occlusion variant', () => {
  it('declares the plain, sampled-depth and mask pairs, each with its own layout shape', async () => {
    // A device-only pipeline-validation error (wrong group count) never surfaces in a
    // headless suite, so the layout shape is pinned here.
    const { calls, renderPipelines } = await build();
    const groupCounts = calls.createPipelineLayout.map(
      (layout) => Array.from(layout.bindGroupLayouts).length,
    );
    expect(groupCounts).toEqual([1, 1, 2, 2, 2, 2]);
    expect(renderPipelines).toHaveLength(6);
  });

  it('picks the pipeline pair from the occlusion it is handed', async () => {
    // The dome's labels must go through the mask pair: the sampled-depth pair bound to
    // a mask view is a device-only validation error, and the plain pair hides nothing.
    const { renderer, view, device } = await build();
    const records = stageRecords([{ text: 'A', position: [0, 0, -1] }]);
    uploadLabelRecords(renderer, records, FIXTURE_ATLASES);
    const ready_ = view;
    const leadersOf = (scene?: OverlaySceneOcclusion): string => {
      const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
      const viewArg = { projection: STAGE_CAMERA.output, hoveredPick: null, selectedPick: null };
      drawLabels(pass, ready_, records, viewArg, scene);
      const setPipeline = device.calls.passes
        .at(-1)!
        .commands.find((c) => c.method === 'setPipeline');
      return setPipeline ? (setPipeline.args[0] as { label: string }).label : 'none';
    };
    const maskView = { id: 'mask' } as unknown as GPUTextureView;

    expect(leadersOf()).toBe('label-pipeline-leaders');
    expect(leadersOf({ kind: 'mask', maskView })).toBe('label-pipeline-occlude-mask-leaders');
    const maskGroup = device.calls.createBindGroup.at(-1)!;
    expect(Array.from(maskGroup.entries)).toEqual([{ binding: 0, resource: maskView }]);
    expect(
      leadersOf({ kind: 'sampled-depth', colorView: maskView, depthView: maskView, frame: null }),
    ).toBe('label-pipeline-occlude-leaders');
  });

  it('the mask stages link without the sampled-depth joint, and read the mask in both', () => {
    // group(1) is one texture in the mask layout: a stray `lib::sceneDepth` binding in
    // either stage is a pipeline-validation error only a device reports.
    for (const code of [vsOccludeMaskCode.code, fsOccludeMaskCode.code]) {
      expect(code).toContain('occlusionMaskTex');
      expect(code).not.toContain('sceneDepthTex');
      expect(code).not.toContain('sceneColorTex');
    }
    expect(vsOccludeMaskCode.code).toContain('fn vsOccludeMask');
    expect(vsOccludeMaskCode.code).toContain('fn vsLeaderOccludeMask');
    expect(vsOccludeMaskCode.code).not.toContain('fn vsOcclude(');
  });

  it('draws the occlusion pipeline through vsOcclude, never vs — vs must stay clear of group(1)', async () => {
    // vertex.wesl's 'vs' cannot statically reference lib::sceneDepth's group(1)
    // bindings (the plain pipeline's layout has none), so the occlusion
    // pipeline's vertex stage MUST come from the separate vertexOcclude.wesl
    // module's 'vsOcclude' entry — a device-only pipeline-validation error
    // (group(1) used but not in the layout) never surfaces in this headless
    // suite, so pin the entry point here.
    const { renderPipelines } = await build();
    const plain = renderPipelines.find((p) => p.label === 'label-pipeline-glyphs');
    const occlude = renderPipelines.find((p) => p.label === 'label-pipeline-occlude-glyphs');
    expect(plain!.vertex.entryPoint).toBe('vs');
    expect(occlude!.vertex.entryPoint).toBe('vsOcclude');
  });

  it('blends the occlusion pipeline PREMULTIPLIED — the contract sceneTransmittance depends on', async () => {
    // `fragmentOcclude.wesl` returns `shade(...) * sceneTransmittance(...)`:
    // one scalar scaling an already-premultiplied rgba. That is only a fade
    // under a `one` source factor. Flip this target to the compositor's
    // straight-alpha OVER (`src-alpha`) and the hardware multiplies by alpha a
    // SECOND time — captions crush toward black instead of fading out, on a
    // device only. The shader can't state the requirement; this can.
    const { renderPipelines } = await build();
    const occlude = renderPipelines.find((p) => p.label?.includes('occlude'));
    const target = Array.from(occlude!.fragment!.targets!)[0]!;
    expect(target!.blend?.color.srcFactor).toBe('one');
    expect(target!.blend?.color.dstFactor).toBe('one-minus-src-alpha');
  });
});
