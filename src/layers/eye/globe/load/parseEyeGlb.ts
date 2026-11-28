/**
 * parseEyeGlb — the whole-eye model (a GLB from `whole_eye.py`, millimetres, +z out of the eye)
 * as the renderer's geometry: the cornea front and sclera meshes, the iris front reduced to its
 * radial profile and its root radius, its pupil margin to a torus and the lens front to a sphere. Reads only what that exporter writes: untransformed nodes, float32
 * attributes, uint16 or uint32 indices.
 */

import type { EyeGeometry } from '../@types/EyeGeometry';
import type { EyeMeshPart } from '../@types/EyeMeshPart';
import type { GlbDocument } from '../@types/GlbDocument';
import { EYE_GLB_NODES } from '../data/eyeGlbNodes.constants';
import { fitIrisMargin } from '../utils/fitIrisMargin';
import { fitLensFront } from '../utils/fitLensFront';
import { irisFrontProfile } from '../utils/irisFrontProfile';
import { irisRootRadius } from '../utils/irisRootRadius';
import { readGlbAccessor } from '../utils/readGlbAccessor';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

export function parseEyeGlb(bytes: ArrayBuffer): EyeGeometry {
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== GLB_MAGIC) throw new Error('parseEyeGlb: not a GLB');
  const jsonLength = header.getUint32(HEADER_BYTES, true);
  if (header.getUint32(HEADER_BYTES + 4, true) !== CHUNK_JSON)
    throw new Error('parseEyeGlb: no JSON chunk');
  const jsonStart = HEADER_BYTES + CHUNK_HEADER_BYTES;
  const doc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, jsonStart, jsonLength)),
  ) as GlbDocument;
  const binHeader = jsonStart + jsonLength;
  if (header.getUint32(binHeader + 4, true) !== CHUNK_BIN)
    throw new Error('parseEyeGlb: no BIN chunk');
  const bin = new Uint8Array(
    bytes,
    binHeader + CHUNK_HEADER_BYTES,
    header.getUint32(binHeader, true),
  );

  const primitivesOf = (name: string) => {
    const primitives =
      doc.meshes[doc.nodes.find((node) => node.name === name)?.mesh ?? -1]?.primitives;
    if (primitives === undefined || primitives.length === 0)
      throw new Error(`parseEyeGlb: no mesh node '${name}'`);
    return primitives;
  };
  const primitiveOf = (name: string) => primitivesOf(name)[0]!;
  const floats = (name: string, semantic: string, index: number | undefined): Float32Array => {
    const values = index === undefined ? undefined : readGlbAccessor(doc, bin, index);
    if (!(values instanceof Float32Array))
      throw new Error(`parseEyeGlb: '${name}' ${semantic} is not float32`);
    return values;
  };
  const attribute = (name: string, semantic: string): Float32Array =>
    floats(name, semantic, primitiveOf(name).attributes[semantic]);
  const part = (name: string): EyeMeshPart => {
    const indices = primitiveOf(name).indices;
    if (indices === undefined) throw new Error(`parseEyeGlb: '${name}' is not indexed`);
    return {
      positions: attribute(name, 'POSITION'),
      normals: attribute(name, 'NORMAL'),
      indices: Uint32Array.from(readGlbAccessor(doc, bin, indices)),
    };
  };

  return {
    cornea: part(EYE_GLB_NODES.cornea),
    sclera: part(EYE_GLB_NODES.sclera),
    irisProfileZ: irisFrontProfile(attribute(EYE_GLB_NODES.iris, 'POSITION')),
    irisRootRadiusMm: irisRootRadius(attribute(EYE_GLB_NODES.iris, 'POSITION')),
    // The margin's rim runs from the front primitive round onto the pigmented back one.
    irisMargin: fitIrisMargin(
      primitivesOf(EYE_GLB_NODES.iris).map((primitive) =>
        floats(EYE_GLB_NODES.iris, 'POSITION', primitive.attributes.POSITION),
      ),
    ),
    lensFront: fitLensFront(attribute(EYE_GLB_NODES.lens, 'POSITION')),
  };
}
