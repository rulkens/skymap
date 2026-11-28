import type { EyeDrawFlags } from '../../@types/subLayers/EyeDrawFlags';

/** Whether a draw's cut is active: a plane with a normal (absent or all zero is none). */
export function isCut(clipPlane: EyeDrawFlags['clipPlane']): boolean {
  return (
    clipPlane !== undefined && (clipPlane[0] !== 0 || clipPlane[1] !== 0 || clipPlane[2] !== 0)
  );
}
