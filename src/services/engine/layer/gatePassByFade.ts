import type { FadeValueOf } from '../../../@types/animation/FadeValueOf';
import type { ShowKey } from '../../../@types/animation/ShowKey';
import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { PassGateProps } from '../../../@types/engine/frame/PassGateProps';
import type { PassPickProps } from '../../../@types/engine/frame/PassPickProps';
import type { EngineState } from '../../../@types/engine/state/EngineState';
import { resolveViewFadeValue } from '../presentation/resolveViewFadeValue';

/**
 * Core's gate for a pass that declares `fade`: resolves its handed value, skips the pass
 * while it is 0 (every item 0), and hands the value to all four methods, so draw and pick
 * never disagree (a pure function of the view: each call gets the same value).
 * `state` is the engine's own, bound at wrap time: `PassState` does not carry the entries.
 */
export function gatePassByFade(
  pass: ContentPass,
  state: Pick<EngineState, 'subsystems' | 'visibilityEntries'>,
): ContentPass {
  const address = pass.fade;
  if (address === undefined) return pass;
  const valueOf = (ctx: FrameView): FadeValueOf<ShowKey> =>
    resolveViewFadeValue(state, ctx, address);
  const isZero = (value: FadeValueOf<ShowKey>): boolean =>
    typeof value === 'number' ? value === 0 : Object.values(value).every((v) => v === 0);
  const gated: ContentPass = {
    ...pass,
    enabled: (props) => {
      const value = valueOf(props.ctx);
      return !isZero(value) && pass.enabled({ ...props, fade: value });
    },
    draw: (props) => pass.draw({ ...props, fade: valueOf(props.ctx) }),
  };
  if (pass.pickEnabled !== undefined) {
    gated.pickEnabled = (props: PassGateProps) => {
      const value = valueOf(props.ctx);
      return !isZero(value) && pass.pickEnabled!({ ...props, fade: value });
    };
  }
  if (pass.drawPick !== undefined) {
    // `Object.assign`: the pick pair is a union member, so a plain write to it has type `never`.
    Object.assign(gated, {
      drawPick: (props: PassPickProps) => pass.drawPick!({ ...props, fade: valueOf(props.ctx) }),
    });
  }
  return gated;
}
