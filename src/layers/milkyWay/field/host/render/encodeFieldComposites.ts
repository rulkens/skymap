/**
 * encodeFieldComposites — the field's reduced-resolution targets folded into
 * an already-open HDR pass, one additive upsample per `plan.composites` entry,
 * in order. The plan is the same value that gated the encode, so a target the
 * frame never cleared (last frame's content) is never summed into HDR.
 *
 * Several draws per frame are legal only because `drawUpsample` writes no uniform buffer of
 * its own, unlike `drawComposite`.
 */
import type { Ready } from '../../../../../@types/rendering/Ready';
import type { UpsampleDef } from '../../../../../@types/rendering/UpsampleDef';
import { drawUpsample } from '../../../../../services/gpu/renderers/upsample/render/draw/drawUpsample';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import { fieldTargetOf } from '../../utils/fieldTargetOf';

export function encodeFieldComposites(
  pass: GPURenderPassEncoder,
  upsample: Ready<UpsampleDef>,
  plan: FieldFramePlan,
  targets: GalaxyFieldRenderTargets,
): void {
  for (const id of plan.composites) drawUpsample(pass, upsample, fieldTargetOf(targets, id).view);
}
