/**
 * The part tree drives the panel, the link and every draw switch, so a row hung on a missing
 * parent would vanish from the panel, a sub-layer no row switches would never draw, and a parent
 * that failed to gate would leave its parts drawn behind an off switch. A cell mesh's colour and
 * its row's swatch are kept apart (look and panel), so a swatch that set another colour would do nothing.
 */
import { describe, expect, it } from 'vitest';
import { EYE_SUB_LAYERS } from '../../../../../src/layers/eye/globe/data/eyeSubLayers.constant';
import { CELL_ASSETS } from '../../../../../src/layers/retinalCells/chain/data/cellAssets.constant';
import { CELL_MESH_LOOKS } from '../../../../../src/layers/retinalCells/chain/data/cellMeshLooks.constant';
import { MODEL_PARTS } from '../../../src/model/data/modelParts.constant';
import { isModelPartDrawn } from '../../../src/model/utils/isModelPartDrawn';
import { cellFlagsOf } from '../../../src/params/utils/cellFlagsOf';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';
import { paramsSearch } from '../../../src/params/utils/paramsSearch';
import { parseParamsUrl } from '../../../src/params/utils/parseParamsUrl';
import { subLayerFlagsOf } from '../../../src/params/utils/subLayerFlagsOf';

const NO_CUT = [0, 0, 0, 0] as const;

describe('MODEL_PARTS', () => {
  it('hangs every row on a row above it', () => {
    const seen = new Set<string>();
    for (const part of MODEL_PARTS) {
      if ('parent' in part) expect(seen, part.id).toContain(part.parent);
      seen.add(part.id);
    }
  });

  it('switches every eye sub-layer from exactly one row', () => {
    const switched = MODEL_PARTS.flatMap((part) => ('subLayer' in part ? [part.subLayer] : []));
    expect([...switched].sort()).toEqual(EYE_SUB_LAYERS.map(({ id }) => id).sort());
  });

  it('draws a part only while every row above it is on, and keeps its own value', () => {
    const values = parseParamsUrl('cells=1&ganglion=0');
    expect(isModelPartDrawn(values, 'membrane')).toBe(false);
    expect(isModelPartDrawn(values, 'envelope')).toBe(false);
    expect(isModelPartDrawn(values, 'bipolar')).toBe(true);
    expect(values.membrane).toBe(true);
    values.cells = false;
    expect(isModelPartDrawn(values, 'bipolar')).toBe(false);
    expect(cellFlagsOf(values, CELL_ASSETS.chain.parts, NO_CUT).neighbours).toBe(false);
    expect(subLayerFlagsOf(parseParamsUrl('retinasurface=0')).subLayers.retina).toBe(false);
    expect(subLayerFlagsOf(defaultParamValues()).subLayers.retina).toBe(true);
  });

  it('gates the chromatin by the nucleus, which keeps the chromatin’s own value', () => {
    const values = parseParamsUrl('nucleus=0&chromatin=1');
    expect(values.chromatin).toBe(true);
    expect(cellFlagsOf(values, CELL_ASSETS.chain.parts, NO_CUT).chromatin).toBe(0);
    values.nucleus = true;
    expect(cellFlagsOf(values, CELL_ASSETS.chain.parts, NO_CUT).chromatin).toBe(1);
  });

  it('writes a link that reads back to the same values, off rows under off parents included', () => {
    for (const link of ['', 'cells=0', 'nucleus=0&chromatin=1', 'cells=0&cone=0&ganglion=0']) {
      expect(paramsSearch(parseParamsUrl(link)), link).toBe(link);
    }
  });

  it('switches the cone’s five meshes with its one row, each keeping its own look', () => {
    const flags = (link: string) =>
      cellFlagsOf(parseParamsUrl(link), CELL_ASSETS.chain.parts, NO_CUT).parts;
    const cone = ['pedicle', 'coneFibre', 'coneBody', 'innerSegment', 'outerSegment'];
    for (const id of cone) expect(flags('cone=0')[id], id).toBe(false);
    for (const id of cone) expect(flags('cone=1')[id], id).toBe(true);
    const looks = CELL_ASSETS.chain.parts.filter((part) => cone.includes(part.id));
    expect(looks.map((part) => part.synapses === true)).toEqual([true, false, false, false, false]);
  });

  it('switches every cell mesh from exactly one row, whose swatch is the mesh’s colour', () => {
    for (const [mesh, { colour }] of Object.entries(CELL_MESH_LOOKS)) {
      const rows = MODEL_PARTS.filter(
        (part) => 'meshes' in part && (part.meshes as readonly string[]).includes(mesh),
      );
      expect(rows.length, mesh).toBe(1);
      expect('colour' in rows[0]! && rows[0].colour, mesh).toBe(colour);
    }
  });
});
