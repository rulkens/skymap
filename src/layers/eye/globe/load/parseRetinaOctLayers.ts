import type { EyeRetinaOct } from '../@types/retinaOct/EyeRetinaOct';
import type { EyeRetinaOctLayers } from '../@types/retinaOct/EyeRetinaOctLayers';

/** The OCT boundary maps the sidecar names, checked against the sidecar's size. */
export function parseRetinaOctLayers(oct: EyeRetinaOct, maps: ArrayBuffer): EyeRetinaOctLayers {
  const { width, height, names, file } = oct.layers;
  const expected = width * height * names.length * Uint16Array.BYTES_PER_ELEMENT;
  if (maps.byteLength !== expected) {
    throw new Error(`retina OCT: ${file} is ${maps.byteLength} bytes, expected ${expected}`);
  }
  // Little-endian, as every WebGPU platform is.
  return { oct, codes: new Uint16Array(maps) };
}
