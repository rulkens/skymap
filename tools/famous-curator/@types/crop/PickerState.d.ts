import type { WikipediaImage } from '../../ui/wikipediaArticleImages';

export type PickerState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'loaded'; images: WikipediaImage[] }
  | { kind: 'empty' }
  | { kind: 'error'; message: string };
