/**
 * The tone attribute is worked out at load: a piece must read as one object (one tone over all its
 * vertices), the same file must load with the same tones, and two pieces must differ; a part with
 * no tone (the nucleus) must stay exactly its swatch; a synapse patch must peak on its point and
 * end at its radius.
 */
import { describe, expect, it } from 'vitest';
import {
  SYNAPSE_PATCH_RADIUS_UM,
  TONE_SNORM_MAX,
} from '../../../../../src/layers/retinalCells/tone/data/cellTone.constants';
import { cellVertexTone } from '../../../../../src/layers/retinalCells/tone/utils/cellVertexTone';

// Twelve small triangles 1 µm apart, each its own piece.
const PIECES = 12;
const mesh = () => {
  const positions = new Float32Array(PIECES * 9);
  for (let piece = 0; piece < PIECES; piece++) {
    positions.set([piece, 0, 0, piece + 0.1, 0, 0, piece, 0.1, 0], piece * 9);
  }
  const indices = Uint32Array.from({ length: PIECES * 3 }, (_, i) => i);
  return { positions, normals: new Float32Array(positions.length), indices };
};
const channelsOf = (tone: Int8Array, vertex: number) =>
  Array.from(tone.subarray(vertex * 4, vertex * 4 + 3));

describe('cellVertexTone', () => {
  it('gives each piece one tone, the same on every load, different between pieces', () => {
    const tone = cellVertexTone(mesh(), { tone: 'piece' }, new Float32Array(0));
    const again = cellVertexTone(mesh(), { tone: 'piece' }, new Float32Array(0));
    expect(Array.from(again)).toEqual(Array.from(tone));
    const perPiece = Array.from({ length: PIECES }, (_, piece) => {
      const first = channelsOf(tone, piece * 3);
      expect(channelsOf(tone, piece * 3 + 1)).toEqual(first);
      expect(channelsOf(tone, piece * 3 + 2)).toEqual(first);
      return first.join();
    });
    expect(new Set(perPiece).size).toBe(PIECES);
    expect(Math.max(...Array.from(tone).map(Math.abs))).toBeLessThanOrEqual(TONE_SNORM_MAX);
  });

  it('leaves a part without a tone all zero', () => {
    expect(cellVertexTone(mesh(), {}, Float32Array.from([0, 0, 0])).every((v) => v === 0)).toBe(
      true,
    );
  });

  it('peaks a synapse patch on its point and ends it at the radius', () => {
    const positions = Float32Array.from([
      ...[5, 5, 5],
      ...[5 + SYNAPSE_PATCH_RADIUS_UM / 2, 5, 5],
      ...[5 + SYNAPSE_PATCH_RADIUS_UM * 1.01, 5, 5],
    ]);
    const part = { positions, normals: positions, indices: Uint32Array.from([0, 1, 2]) };
    const tone = cellVertexTone(part, { synapses: true }, Float32Array.from([5, 5, 5, 40, 0, 0]));
    const weights = [0, 1, 2].map((vertex) => tone[vertex * 4 + 3]);
    expect(weights[0]).toBe(TONE_SNORM_MAX);
    expect(weights[1]).toBeGreaterThan(0);
    expect(weights[1]).toBeLessThan(TONE_SNORM_MAX);
    expect(weights[2]).toBe(0);
  });
});
