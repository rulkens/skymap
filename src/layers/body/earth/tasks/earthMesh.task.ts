import { concatCubeSphereFaces } from '../utils/concatCubeSphereFaces';

/**
 * Task for Earth's cube-sphere: 6 x 48^2 quads cost 6 ms cold on a Mac and several times that on
 * a phone, which stalled the boot frame when the renderer built it inline.
 */
export const earthMesh = concatCubeSphereFaces;
