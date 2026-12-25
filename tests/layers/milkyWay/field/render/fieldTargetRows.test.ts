import { fake } from '../../../../helpers/fake';
/**
 * The dust transmit pass reads the dust map with a 1:1 `textureLoad` and
 * writes one colour attachment per layer, so a row that drifts from the dust
 * map's size or from the shader's output count draws wrong with no error.
 */
import { describe, expect, it } from 'vitest';

import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { RenderTargetSpec } from '../../../../../src/@types/engine/frame/RenderTargetSpec';
import { DUST_TRANSMIT_ROW_ID } from '../../../../../src/layers/milkyWay/field/data/dustTransmitRow';
import { FIELD_TARGET_ROWS } from '../../../../../src/layers/milkyWay/field/render/fieldTargetRows';
import { fieldTargetRowId } from '../../../../../src/layers/milkyWay/field/utils/fieldTargetRowId';
import { weslStructLayouts } from '../../../../../tools/utils/wesl/weslStructLayouts';
import FRAGMENT from '../../../../../src/services/gpu/shaders/milkyWay/field/dustTransmit/fragment.wesl?static';

// Every divisor distinct, so only the dust map's own can match it.
const state = fake<EngineState>({
  settings: {
    milkyWay: { field: { divisors: { dustMap: 7, field: 2, shells: 3, young: 4, dig: 5 } } },
  },
});

function rowOf(id: string): RenderTargetSpec {
  const row = FIELD_TARGET_ROWS.find((candidate) => candidate.id === id);
  if (!row) throw new Error(`no ${id} row`);
  return row;
}

const divisorOf = (row: RenderTargetSpec): number =>
  typeof row.scale === 'function' ? row.scale(state) : row.scale;

describe('FIELD_TARGET_ROWS', () => {
  it("sizes the dust transmit row by the dust map's divisor", () => {
    expect(divisorOf(rowOf(fieldTargetRowId('dustMap')))).toBe(7);
    expect(divisorOf(rowOf(DUST_TRANSMIT_ROW_ID))).toBe(7);
  });

  it('gives the dust transmit row one layer per output of its fragment stage', () => {
    // Stage IO is not a bound struct, so the shader's `structs` omits it; lay the linked source out.
    const outputs = weslStructLayouts(FRAGMENT.code).DustTransmitLayers!.uniform!.fields;
    expect(rowOf(DUST_TRANSMIT_ROW_ID).layers).toBe(Object.keys(outputs).length);
  });
});
