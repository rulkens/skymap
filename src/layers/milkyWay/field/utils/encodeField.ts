import type { Ready } from '../../../../@types/rendering/Ready';
import type { FieldEncodeArgs } from '../render/@types/FieldEncodeArgs';
import type { FieldRig } from '../stages/@types/FieldRig';
import type { FieldState } from '../stages/@types/FieldState';
import type { GalaxyFieldDef } from '../@types/GalaxyFieldDef';
import type { IsmMapDef } from '../ismMap/@types/IsmMapDef';
import { FIELD_COMPONENT_FLOATS } from '../header/utils/packFieldUniforms';
import { buildFieldHeaderInputs } from '../header/utils/buildFieldHeaderInputs';
import { deriveFieldFrameLanes } from '../host/utils/deriveFieldFrameLanes';
import { encodeFieldFrame } from '../render/encode/encodeFieldFrame';
import { mapHiiTiers } from '../starFormation/data/hiiTiers';
import { fieldFrameTextures } from './fieldFrameTextures';
import { fieldTargetOf } from './fieldTargetOf';
import { youngStarsFor } from './youngStarsFor';

/**
 * One view's field: the derived lanes and headers, the frame's bind groups, then the passes. The
 * app's compute row and the tool's frame both call it, so they draw the same picture. Reads the
 * model through the input the last `syncField` settled on; the caller has checked
 * `fieldDrawable`, so the three volumes are baked.
 */
export function encodeField(
  encoder: GPUCommandEncoder,
  rig: FieldRig,
  state: FieldState,
  renderers: { readonly field: Ready<GalaxyFieldDef>; readonly ism: Ready<IsmMapDef> },
  args: FieldEncodeArgs,
): void {
  const { field, ism } = renderers;
  const { tuning, plan, camera, targets } = args;
  const input = state.input?.value;
  if (!input) throw new Error('encodeField: the field has not synced yet');
  const { model } = state;
  const fieldCounts = model.fieldPack.get(input).counts;
  const hiiPack = model.hiiPack.get(input);
  const dustHeaderLanes = model.dustHeaderLanes.get(input);
  const central = model.centralField.get(input);
  const sizeOf = (target: {
    readonly sizePx: { readonly width: number; readonly height: number };
  }): [number, number] => [target.sizePx.width, target.sizePx.height];

  const headers = buildFieldHeaderInputs({
    camera,
    frame: deriveFieldFrameLanes({
      camera,
      exposure: args.exposure,
      fade: args.fade,
      dustReachR: dustHeaderLanes.reachR,
      youngDiscFade: plan.youngDiscFade,
      render: tuning.render,
    }),
    render: tuning.render,
    model: {
      fieldCounts,
      dustHeaderLanes,
      hiiCount: hiiPack.packed.length / FIELD_COMPONENT_FLOATS,
      // `?? 0`/`?? 1`: a preset saved before these knobs existed carries no such key.
      hiiTexture: {
        scale: tuning.field.hii.shells.textureScale ?? 0,
        contrast: tuning.field.hii.shells.textureContrast ?? 1,
      },
      youngStars: youngStarsFor(state, tuning),
      armCloudReservation: central.armCloudReservation,
      spurCloudReservation: central.spurCloudReservation,
    },
    targetSizes: {
      field: sizeOf(targets.field),
      dustMap: sizeOf(targets.dustMap),
      // Only the extras pass reads this size, and it never runs without the target.
      extras: sizeOf(targets.extras ?? targets.field),
      ...mapHiiTiers((kind) => sizeOf(fieldTargetOf(targets, kind))),
    },
  });
  encodeFieldFrame(encoder, field, {
    plan,
    targets,
    ism,
    textures: fieldFrameTextures(rig, ism, targets),
    headers,
    fieldCounts,
    hiiSegments: hiiPack.segments,
    dustViewWanted: tuning.render.debugViews.dust > 0,
    timestampWrites: args.timestampWrites,
  });
}
