import { fake } from '../../helpers/fake';
import { describe, expect, it } from 'vitest';
import { layerUiContents } from '../../../src/utils/layer/layerUiContents';
import type { Layer } from '../../../src/@types/engine/layer/Layer';
import type { LayerDetailCard } from '../../../src/@types/engine/layer/LayerDetailCard';
import type { LayerMainSectionProps } from '../../../src/@types/engine/layer/LayerMainSectionProps';
import type { LayerToggleRow } from '../../../src/@types/engine/layer/LayerToggleRow';
import type { LayerUiEntry } from '../../../src/@types/engine/layer/LayerUiEntry';
import type { LayerUiSection } from '../../../src/@types/engine/layer/LayerUiSection';

function stubLayer(name: string, ui: readonly LayerUiEntry[]): Layer<string, unknown> {
  return fake<Layer<string, unknown>>({ name, ui });
}

// Each content is its own object, so a result is checked by identity, not by shape.
const section = (): LayerUiSection<LayerMainSectionProps> => () => null;
const debugSection = (): LayerUiSection => () => null;

describe('layerUiContents', () => {
  it('keeps only the asked slot, in layer then entry order', () => {
    const aMain1 = section();
    const aMain2 = section();
    const bMain = section();
    const aDebug = debugSection();
    const bRow: LayerToggleRow = { toggle: 'asteroids', label: 'b-row' };
    const bDetail = fake<LayerDetailCard>({ type: 'b' });
    const layers = [
      stubLayer('a', [
        { slot: 'main', title: 'a', content: aMain1 },
        { slot: 'debug', content: aDebug },
        { slot: 'main', title: 'a', content: aMain2 },
      ]),
      stubLayer('b', [
        { slot: 'labelsAndGuides', content: bRow },
        { slot: 'main', title: 'b', content: bMain },
        { slot: 'detailCard', content: bDetail },
      ]),
    ];

    expect(layerUiContents(layers, 'main')).toEqual([aMain1, aMain2, bMain]);
    expect(layerUiContents(layers, 'debug')).toEqual([aDebug]);
    expect(layerUiContents(layers, 'labelsAndGuides')).toEqual([bRow]);
    expect(layerUiContents(layers, 'detailCard')).toEqual([bDetail]);
  });

  it('returns an empty list when no Layer declares ui', () => {
    const layers = [fake<Layer<string, unknown>>({ name: 'a' })];
    expect(layerUiContents(layers, 'main')).toEqual([]);
  });
});
