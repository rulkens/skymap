import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import { fieldTargetOf } from '../../utils/fieldTargetOf';

/**
 * the field's reduced-resolution targets folded into
 * an already-open HDR pass, one additive upsample per `plan.composites` entry,
 * in order. The plan is the same value that gated the encode, so a target the
 * frame never cleared (last frame's content) is never summed into HDR.
 *
 * `composite` draws one target's view: the caller picks the plain or the extincted upsample
 * (each target dimmed by the dust's full column as v1's glow is, spec R14, on top of the field's
 * own in-shader dust: the owner accepts the double count). Several draws per frame are legal
 * only because neither upsample writes a uniform that differs between them.
 */
export function encodeFieldComposites(
  plan: FieldFramePlan,
  targets: GalaxyFieldRenderTargets,
  composite: (view: GPUTextureView) => void,
): void {
  for (const id of plan.composites) composite(fieldTargetOf(targets, id).view);
}
