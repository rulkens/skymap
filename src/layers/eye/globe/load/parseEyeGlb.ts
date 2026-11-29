/**
 * parseEyeGlb — the whole-eye model (`whole_eye.py`'s shell GLB, millimetres, +z out of the eye)
 * as the renderer's geometry: every primitive of the nodes each sub-layer owns, the outer shell
 * split by material into the cornea, the sclera and the grafted optic nerve's primitives,
 * the iris front reduced to its radial profile and its root radius, its pupil margin to a torus
 * and the lens front to a sphere. Reads only what that exporter writes: untransformed nodes,
 * float32 attributes, uint16 or uint32 indices.
 */

import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeSubLayerId } from '../@types/subLayers/EyeSubLayerId';
import type { EyeSurface } from '../@types/geometry/EyeSurface';
import { EYE_GLB_NODES, EYE_SHELL_MATERIALS } from '../data/eyeGlbNodes.constants';
import { EYE_SUB_LAYERS } from '../data/eyeSubLayers.constant';
import { fitIrisMargin } from '../utils/fitIrisMargin';
import { fitLensFront } from '../utils/fitLensFront';
import { irisFrontProfile } from '../utils/irisFrontProfile';
import { irisRootRadius } from '../utils/irisRootRadius';
import { readGlbAccessor } from '../../../../utils/eye/readGlbAccessor';
import { readGlbChunks } from '../../../../utils/eye/readGlbChunks';

export function parseEyeGlb(bytes: ArrayBuffer): EyeGeometry {
  const { doc, bin } = readGlbChunks(bytes, 'parseEyeGlb');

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
      const { POSITION, NORMAL, TEXCOORD_0, _OCCLUSION } = primitive.attributes;
      return {
        node,
        material: doc.materials?.[primitive.material ?? -1]?.name ?? null,
        positions: floats(node, 'POSITION', POSITION),
        normals: floats(node, 'NORMAL', NORMAL),
        uvs: TEXCOORD_0 === undefined ? null : floats(node, 'TEXCOORD_0', TEXCOORD_0),
        occlusion: _OCCLUSION === undefined ? null : floats(node, '_OCCLUSION', _OCCLUSION),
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
  const sclera = shellPart(EYE_SHELL_MATERIALS.sclera);
  // The nerve sheath is grafted into the sclera's cage; drawn apart, it meets it vertex for vertex.
  const opticNerve = shell.filter((surface) => surface !== cornea && surface !== sclera);
  const [irisFront] = requiredPrimitivesOf(EYE_GLB_NODES.iris);
  const [lens] = requiredPrimitivesOf(EYE_GLB_NODES.lens);
  const irisPositions = floats(EYE_GLB_NODES.iris, 'POSITION', irisFront!.attributes.POSITION);

  return {
    cornea,
    sclera,
    opticNerve,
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
