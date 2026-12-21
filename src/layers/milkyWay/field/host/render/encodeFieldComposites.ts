import type { Ready } from '../../../../../@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../@types/rendering/UpsampleDef';
import { drawExtinctedUpsample } from '../../../../../services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import { fieldTargetOf } from '../../utils/fieldTargetOf';

/**
 * the field's reduced-resolution targets folded into
 * an already-open HDR pass, one additive upsample per `plan.composites` entry,
 * in order. The plan is the same value that gated the encode, so a target the
 * frame never cleared (last frame's content) is never summed into HDR.
 *
 * Each target is dimmed by the dust's full column as v1's glow is (spec R14), on top of the
 * field's own in-shader dust: the owner accepts the double count. Several draws per frame are
 * legal only because `drawExtinctedUpsample` writes no uniform buffer of its own, unlike
 * `drawComposite`.
 */
export function encodeFieldComposites(
  pass: GPURenderPassEncoder,
  upsample: Ready<UpsampleDef>,
  extinction: GPUBindGroup,
  plan: FieldFramePlan,
  targets: GalaxyFieldRenderTargets,
): void {
  for (const id of plan.composites) {
    drawExtinctedUpsample(pass, upsample, fieldTargetOf(targets, id).view, extinction);
  }
}
