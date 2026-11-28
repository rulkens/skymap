import { mat4, vec3 } from 'wgpu-matrix';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import type { EyeRay } from '../../../@types/pick/EyeRay';

/** The ray from the camera through a canvas point (CSS px from the canvas's top left). */
export function rayThroughPx(
  view: EyeView,
  xPx: number,
  yPx: number,
  widthPx: number,
  heightPx: number,
): EyeRay {
  const ndc = [(xPx / widthPx) * 2 - 1, 1 - (yPx / heightPx) * 2, 1];
  // The far plane's point (WebGPU depth 1) behind the pixel; transformMat4 divides by w.
  const far = vec3.transformMat4(ndc, mat4.inverse(view.viewProj));
  const dir = vec3.normalize(vec3.sub(far, view.cameraPosMm));
  return { origin: view.cameraPosMm, dir: [dir[0]!, dir[1]!, dir[2]!] };
}
