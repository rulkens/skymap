/**
 * parseEyeGlb — the whole-eye model (`whole_eye.py`'s shell GLB, millimetres, +z out of the eye)
 * as the renderer's geometry: every primitive of the nodes each sub-layer owns, the outer shell
 * split by material into the cornea and the rest (sclera and grafted optic nerve, shaded alike),
 * the iris front reduced to its radial profile and its root radius, its pupil margin to a torus
 * and the lens front to a sphere. Reads only what that exporter writes: untransformed nodes,
 * float32 attributes, uint16 or uint32 indices.
 */

import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeSubLayerId } from '../@types/subLayers/EyeSubLayerId';
import type { EyeSurface } from '../@types/geometry/EyeSurface';
import type { GlbDocument } from '../@types/geometry/GlbDocument';
import { EYE_GLB_NODES, EYE_SHELL_MATERIALS } from '../data/eyeGlbNodes.constants';
import { EYE_SUB_LAYERS } from '../data/eyeSubLayers.constant';
import { fitIrisMargin } from '../utils/fitIrisMargin';
import { fitLensFront } from '../utils/fitLensFront';
import { irisFrontProfile } from '../utils/irisFrontProfile';
import { irisRootRadius } from '../utils/irisRootRadius';
import { mergeMeshParts } from '../utils/mergeMeshParts';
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

  const primitivesOf = (name: string) =>
    doc.meshes[doc.nodes.find((node) => node.name === name)?.mesh ?? -1]?.primitives ?? [];
  const requiredPrimitivesOf = (name: string) => {
    const primitives = primitivesOf(name);
    if (primitives.length === 0) throw new Error(`parseEyeGlb: no mesh node '${name}'`);
    return primitives;
  };
  const floats = (name: string, semantic: string, index: number | undefined): Float32Array => {
    const values = index === undefined ? undefined : readGlbAccessor(doc, bin, index);
    if (!(values instanceof Float32Array))
      throw new Error(`parseEyeGlb: '${name}' ${semantic} is not float32`);
    return values;
  };
  const surfacesOf = (node: string): EyeSurface[] =>
    primitivesOf(node).map((primitive) => {
      if (primitive.indices === undefined) throw new Error(`parseEyeGlb: '${node}' is not indexed`);
      const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;
      return {
        node,
        material: doc.materials?.[primitive.material ?? -1]?.name ?? null,
        positions: floats(node, 'POSITION', POSITION),
        normals: floats(node, 'NORMAL', NORMAL),
        uvs: TEXCOORD_0 === undefined ? null : floats(node, 'TEXCOORD_0', TEXCOORD_0),
        indices: Uint32Array.from(readGlbAccessor(doc, bin, primitive.indices)),
      };
    });
  const surfaces = Object.fromEntries(
    EYE_SUB_LAYERS.map((row) => [row.id, row.nodes.flatMap(surfacesOf)]),
  ) as Record<EyeSubLayerId, EyeSurface[]>;

  const shell = surfaces.eyeball.filter((surface) => surface.node === EYE_GLB_NODES.shell);
  const shellPart = (material: string) => {
    const part = shell.find((surface) => surface.material === material);
    if (part === undefined)
      throw new Error(`parseEyeGlb: no '${material}' primitive in '${EYE_GLB_NODES.shell}'`);
    return part;
  };
  const cornea = shellPart(EYE_SHELL_MATERIALS.cornea);
  // The nerve sheath is grafted into the sclera's cage: one surface, so it shades as sclera.
  const sclera = mergeMeshParts([
    shellPart(EYE_SHELL_MATERIALS.sclera),
    ...shell.filter(
      (surface) =>
        surface.material !== EYE_SHELL_MATERIALS.cornea &&
        surface.material !== EYE_SHELL_MATERIALS.sclera,
    ),
  ]);
  const [irisFront] = requiredPrimitivesOf(EYE_GLB_NODES.iris);
  const [lens] = requiredPrimitivesOf(EYE_GLB_NODES.lens);
  const irisPositions = floats(EYE_GLB_NODES.iris, 'POSITION', irisFront!.attributes.POSITION);

  return {
    cornea,
    sclera,
    surfaces,
    irisProfileZ: irisFrontProfile(irisPositions),
    irisRootRadiusMm: irisRootRadius(irisPositions),
    // The margin's rim runs from the front primitive round onto the pigmented back one.
    irisMargin: fitIrisMargin(
      requiredPrimitivesOf(EYE_GLB_NODES.iris).map((primitive) =>
        floats(EYE_GLB_NODES.iris, 'POSITION', primitive.attributes.POSITION),
      ),
    ),
    lensFront: fitLensFront(floats(EYE_GLB_NODES.lens, 'POSITION', lens!.attributes.POSITION)),
  };
}
