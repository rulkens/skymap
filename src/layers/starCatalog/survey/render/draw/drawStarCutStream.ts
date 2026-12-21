import type { Ready } from '../../../../../@types/rendering/Ready';
import { AGG_DRAW_BYTE_OFFSET } from '../../../../../services/gpu/octree/octreeCutLayout';
import { bufferBindGroup } from '../../../../../services/gpu/resources/bufferBindGroup';
import STAR_VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { StarCatalogCutDrawArgs } from '../../../octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarCatalogDef } from '../../@types/StarCatalogDef';
import { STAR_CAMERA_STRIDE_BYTES } from '../../data/starCameraStrideBytes';
import { starFocusUniforms } from '../../utils/starFocusUniforms';
import { STAR_CAMERA_LAYOUT } from '../layouts/starCameraLayout';

const STAR_UNIFORMS = STAR_VERTEX.structs.StarUniforms.uniform;

/**
 * One stream of a source's GPU cut into a view, with one `drawIndirect`. Aggregates draw LINEAR
 * for `star-upsample` to knee; a capture face has no upsample pass, so its aggregates take the
 * knee'd pipeline. A source whose cut has not run yet draws nothing.
 */
export function drawStarCutStream(
  pass: GPURenderPassEncoder,
  { device, pipelines, resources }: Ready<StarCatalogDef>,
  args: StarCatalogCutDrawArgs,
): void {
  const entry = resources.sources.get(args.source);
  const state = args.capture ? entry?.capture : entry?.live;
  if (entry === undefined || state === undefined || state === null || state.lastMs === null) return;

  // Identical bytes for every source within one view slot, so the repeated write is idempotent.
  const camera = args.stream === 'leaf' ? resources.leafCamera : resources.aggregateCamera;
  const offset = args.viewSlot * STAR_CAMERA_STRIDE_BYTES;
  writeUniformBuffer(
    device,
    camera,
    STAR_UNIFORMS,
    {
      cam: { viewProj: args.vp, viewportPx: args.viewportPx, pxPerRad: args.pxPerRad },
      sizePx: args.sizePx,
      brightness: args.brightness,
      glowOverlap: args.glowOverlap,
      pickPass: 0, // the visual path
      aggregateIntensityCap: args.aggregateIntensityCap,
      pxPerRad: args.pxPerRad,
      ...starFocusUniforms(args.focus),
      pickCode: 0,
    },
    offset,
  );

  const knee = args.stream === 'leaf' || args.capture;
  pass.setPipeline(knee ? pipelines.kneed : pipelines.linear);
  pass.setBindGroup(
    0,
    bufferBindGroup(device, STAR_CAMERA_LAYOUT, camera, offset, STAR_UNIFORMS.size),
  );
  pass.setBindGroup(1, state.drawBindGroups[args.stream]);
  pass.setBindGroup(2, entry.recordsBindGroup);
  pass.drawIndirect(state.draws, args.stream === 'leaf' ? 0 : AGG_DRAW_BYTE_OFFSET);
}
