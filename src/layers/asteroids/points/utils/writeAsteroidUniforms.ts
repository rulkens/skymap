import type { AsteroidPointFrame } from '../@types/AsteroidPointFrame';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { AsteroidClass } from '../../../../@types/asteroids/AsteroidClass';
import { ASTEROID_CLASSES } from '../../../../data/asteroids/asteroidClasses';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import { asteroidHCenti } from '../../catalog/utils/asteroidHCenti';
import { ASTEROID_UNIFORM_LAYOUT } from '../data/asteroidUniformLayout';
import { ASTEROID_POINT_STYLE } from '../data/asteroidPointStyle';

/**
 * Fills `scratch` with the frame's `AsteroidUniforms` and uploads it. `dotRadiusPx` is the
 * dot's half-width per class (the pick's is the wider `pickRadiusPx`); `pickBase` is the
 * packed pick word of row 0 (0 in a colour draw).
 */
export function writeAsteroidUniforms(
  device: GPUDevice,
  buffer: GPUBuffer,
  scratch: Float32Array,
  frame: AsteroidPointFrame,
  dotRadiusPx: (cls: AsteroidClass) => number,
  pickBase: number,
): void {
  const sizePx: Vec4 = [0, 0, 0, 0];
  const dotKnee: Vec4 = [0, 0, 0, 0];
  const sizeKneeHCenti: Vec4 = [0, 0, 0, 0];
  const sizeMaxScale: Vec4 = [0, 0, 0, 0];
  const classColor: Vec4[] = [];
  ASTEROID_CLASSES.forEach((cls, k) => {
    const look = frame.classLook[cls];
    classColor.push([look.color[0], look.color[1], look.color[2], frame.classFade[cls]]);
    sizePx[k] = dotRadiusPx(cls);
    dotKnee[k] = look.dotKnee;
    sizeKneeHCenti[k] = asteroidHCenti(look.sizeKneeH);
    sizeMaxScale[k] = frame.sizeByH ? look.sizeMaxScale : 1;
  });
  writeUniforms(ASTEROID_UNIFORM_LAYOUT, scratch, {
    cam: { viewProj: frame.vp, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
    sunFromCamAu: frame.sunFromCamAu,
    windowFade: frame.windowFade,
    classColor,
    selectedCamRelAu: frame.selectedCamRelAu,
    selectedRow: frame.selectedRow,
    pickBase,
    thinGain: frame.thinGain,
    sizeFullHCenti: asteroidHCenti(ASTEROID_POINT_STYLE.sizeFullH),
    sizePx,
    dotKnee,
    sizeKneeHCenti,
    sizeMaxScale,
    beltColor: frame.beltColors.map((c): Vec4 => [c[0], c[1], c[2], 0]),
  });
  device.queue.writeBuffer(buffer, 0, scratch as GPUAllowSharedBufferSource);
}
