import { fake } from '../../../helpers/fake';
import { describe, expect, it } from 'vitest';

import { stellarStreamsSelectionRow } from '../../../../src/layers/stellarStreams/selection/stellarStreamsSelectionRow';
import { unpackPick } from '../../../../src/data/selectionEncoding';
import type { StellarStreamsRuntime } from '../../../../src/layers/stellarStreams/@types/StellarStreamsRuntime';
import type { StellarStreamSelectionRow } from '../../../../src/layers/stellarStreams/selection/@types/StellarStreamSelectionRow';
import { STREAM_META, GD_1 } from '../fixtures/streamMeta';

// Not 0 or 1: the row must pack the code its runtime holds.
const PICK_CODE = 41;
// Meta committed, bin never loaded: what a cold deep link sees.
const runtime = fake<StellarStreamsRuntime>({
  meta: () => STREAM_META,
  pickCode: PICK_CODE,
  renderer: {},
});
const row = stellarStreamsSelectionRow(runtime);

describe('stellarStreamsSelectionRow', () => {
  it('resolvePick and encodePick round-trip every stream', () => {
    for (const m of STREAM_META) {
      const ref = { type: 'stellarStream', slug: m.id } as const;
      const pick = unpackPick(row.encodePick(ref)!)!;
      expect(pick.sourceCode).toBe(PICK_CODE);
      expect(row.resolvePick(pick)).toEqual(ref);
    }
  });

  it('a deep-link ref resolves with the bin unloaded', () => {
    const resolution = row.focusId!.decode('stream-gd-1');
    if (resolution.kind !== 'hit') throw new Error('stream-gd-1 must decode');
    const extracted = row.extractRow(resolution.ref, 0) as StellarStreamSelectionRow;
    expect(extracted.names).toEqual(GD_1.names);
    expect(extracted.positionMpc).toEqual(GD_1.anchorMpc);
    expect(extracted.radiusMpc).toBeCloseTo(GD_1.lengthKpc / 2 / 1000, 9);
  });

  it('focusId decodes stream-gd-1 and refuses other prefixes', () => {
    expect(row.focusId!.decode('stream-gd-1')).toEqual({
      kind: 'hit',
      ref: { type: 'stellarStream', slug: 'gd-1' },
    });
    expect(row.focusId!.encode({ type: 'stellarStream', slug: 'gd-1' })).toBe('stream-gd-1');
    expect(row.focusId!.claims('stream-gd-1')).toBe(true);
    expect(row.focusId!.claims('streams-gd-1')).toBe(false);
    expect(row.focusId!.claims('body-earth')).toBe(false);
    expect(row.focusId!.claims('stream-')).toBe(false);
  });

  it('a slug the committed meta lacks is absent; before the meta lands it answers by format', () => {
    expect(row.focusId!.decode('stream-nope')).toEqual({ kind: 'absent' });
    const cold = stellarStreamsSelectionRow({ ...runtime, meta: () => null });
    expect(cold.focusId!.decode('stream-nope')).toEqual({
      kind: 'hit',
      ref: { type: 'stellarStream', slug: 'nope' },
    });
  });
});
